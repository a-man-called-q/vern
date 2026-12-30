import { dirname, join } from "node:path"
import type { RuntimePlugin, RuntimeScope, RuntimeContext } from "@vernjs/sdk"
import type { RuntimeEntry } from "./plugins"
import { Denied, InvalidFields, Missing } from "./records"

type Source = Omit<RuntimeEntry, "load"> & { entry: string }
function deno() {
  const base = dirname(Bun.resolveSync("deno/package.json", import.meta.dir))
  const target = process.platform + "-" + process.arch + (process.platform === "linux" ? "-glibc" : "")
  return join(
    dirname(Bun.resolveSync("@deno/" + target + "/package.json", base)),
    process.platform === "win32" ? "deno.exe" : "deno",
  )
}
const allowed = new Set([
  "db.list",
  "db.create",
  "db.update",
  "db.delete",
  "storage.get",
  "storage.put",
  "storage.delete",
  "permissions.has",
  "services.call",
  "services.available",
  "jobs.enqueue",
  "events.emit",
  "events.publish",
  "notifications.send",
  "audit.record",
  "tools.list",
  "tools.call",
])
export async function isolated(source: Source): Promise<RuntimePlugin> {
  const raw = await Bun.file(source.entry).text()
  const js = new Bun.Transpiler({ loader: "ts" })
    .transformSync(raw)
    .replace(
      /from\s*["']@vernjs\/sdk["']/g,
      'from "data:text/javascript,export%20const%20defineRuntimePlugin%3Dx%3D%3Ex"',
    )
  const code = Buffer.from(js).toString("base64")
  let worker: ReturnType<typeof launch> | undefined
  function launch(ctx: RuntimeContext) {
    const net =
      source.access?.network.flatMap((key) => {
        const value = ctx.env[key]
        if (!value) return []
        const url = new URL(value)
        if (
          !["http:", "https:"].includes(url.protocol) ||
          !url.hostname ||
          url.hostname.includes(",") ||
          url.hostname.includes("*")
        )
          throw Error("Invalid host")
        return [url.hostname + ":" + (url.port || (url.protocol === "https:" ? "443" : "80"))]
      }) ?? []
    const child = Bun.spawn(
      [
        deno(),
        "run",
        "--no-config",
        "--no-lock",
        "--no-npm",
        "--no-remote",
        "--no-prompt",
        "--deny-import",
        "--deny-env",
        "--deny-read",
        "--deny-write",
        "--deny-run",
        "--deny-ffi",
        "--deny-sys",
        "--v8-flags=--max-old-space-size=128",
        ...(net.length ? ["--allow-net=" + net.join(",")] : []),
        join(import.meta.dir, "runner.mjs"),
      ],
      { env: { DENO_NO_UPDATE_CHECK: "1" }, stdin: "pipe", stdout: "pipe", stderr: "inherit" },
    )
    const scopes = new Map<string, RuntimeScope>()
    const pending = new Map<string, ReturnType<typeof Promise.withResolvers<any>>>()
    const errors = new Map<string, unknown>()
    function send(frame: unknown) {
      child.stdin.write(JSON.stringify(frame) + "\n")
      child.stdin.flush()
    }
    async function receive(frame: any) {
      const { token, key, group, method, args } = frame
      if (["info", "warn", "error"].includes(frame.level)) {
        ctx.logger[frame.level as keyof typeof ctx.logger](...args)
        return
      }
      if (!key) {
        const reply = pending.get(token)
        if (frame.error) reply?.reject(errors.get(token) ?? Error("Plugin failed"))
        else reply?.resolve(frame.value)
        return
      }
      try {
        const scope = scopes.get(token)
        if (
          !scope ||
          typeof group !== "string" ||
          typeof method !== "string" ||
          !allowed.has(group + "." + method) ||
          group.includes(".") ||
          method.includes(".") ||
          !Array.isArray(args)
        )
          throw new Denied()
        if (group === "storage" && method === "put") {
          if (!Array.isArray(args[1])) throw new Denied()
          args[1] = new Uint8Array(args[1])
        }
        const value = await (scope as any)[group][method](...args)
        send({ key, value: value instanceof Uint8Array ? Array.from(value) : value })
      } catch (error) {
        if (
          scopes.has(token) &&
          (error instanceof Denied || error instanceof Missing || error instanceof InvalidFields)
        )
          errors.set(token, error)
        send({ key, error: true })
      }
    }
    function terminate() {
      if (child.exitCode === null) child.kill("SIGKILL")
      for (const reply of pending.values()) reply.reject(Error("Plugin stopped"))
      scopes.clear()
    }
    void (async () => {
      let buffer = ""
      try {
        for await (const chunk of child.stdout.pipeThrough(new TextDecoderStream())) {
          buffer += chunk
          if (buffer.length > 12 * 1024 * 1024) throw Error("Plugin frame too large")
          let i
          while ((i = buffer.indexOf("\n")) >= 0) {
            const frame = JSON.parse(buffer.slice(0, i))
            buffer = buffer.slice(i + 1)
            void receive(frame).catch(terminate)
          }
        }
      } finally {
        terminate()
      }
    })().catch(() => ctx.logger.error("Plugin transport failed"))
    async function call(kind: string, index?: number, scope?: RuntimeScope, body?: unknown) {
      const token = crypto.randomUUID()
      if (child.exitCode !== null) throw Error("Plugin stopped")
      const reply = Promise.withResolvers<any>()
      pending.set(token, reply)
      if (scope) scopes.set(token, scope)
      const timeout = setTimeout(terminate, 90000)
      let streaming = false
      try {
        send({
          kind,
          index,
          token,
          body,
          identity: scope && { user: scope.user, tenant: scope.tenant, jobId: scope.jobId },
        })
        const result = await reply.promise
        if (kind !== "route") return result
        const headers = new Headers({
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
          "content-security-policy": "default-src 'none'; sandbox",
        })
        if (result.type) headers.set("content-type", result.type)
        const stream = result.stream
          ? new ReadableStream({
              async pull(controller) {
                try {
                  const bytes = await call("read", undefined, undefined, token)
                  if (bytes === null) {
                    scopes.delete(token)
                    errors.delete(token)
                    controller.close()
                  } else if (Array.isArray(bytes)) controller.enqueue(new Uint8Array(bytes))
                  else throw Error("Invalid stream")
                } catch (e) {
                  scopes.delete(token)
                  errors.delete(token)
                  throw e
                }
              },
              async cancel() {
                scopes.delete(token)
                errors.delete(token)
                await call("cancel", undefined, undefined, token)
              },
            })
          : null
        const response = new Response(stream, { status: result.status, headers })
        streaming = !!stream
        return response
      } finally {
        clearTimeout(timeout)
        pending.delete(token)
        if (!streaming) {
          scopes.delete(token)
          errors.delete(token)
        }
      }
    }
    return { call, terminate }
  }
  return {
    id: source.id,
    async setup(ctx) {
      worker = launch(ctx)
      const { call } = worker
      const registrations = await call("setup", undefined, undefined, {
        id: source.id,
        env: ctx.env,
        source: code,
      })
      for (const row of registrations) {
        const index = row.pop()
        const [kind, a, b, c] = row
        const handler = (scope: RuntimeScope, data: unknown) => call(kind, index, scope, data)
        switch (kind) {
          case "service":
            ctx.services.provide(a, b, handler)
            break
          case "job":
            ctx.jobs.register(a, b, handler)
            break
          case "event":
            ctx.events.on(a, b, handler)
            break
          case "tool":
            ctx.tools.register(a, b, handler)
            break
          case "schedule":
            ctx.schedule(a, () => call(kind, index))
            break
          case "route":
            ctx.route(a, b, {
              action: c,
              async handler(scope, req) {
                const bytes: number[] | undefined = req.body ? [] : undefined
                if (req.body && bytes) {
                  for await (const chunk of req.body) {
                    if (bytes.length + chunk.length > 1048576)
                      return Response.json({ error: "Request too large" }, { status: 413 })
                    for (const byte of chunk) bytes.push(byte)
                  }
                }
                return call(kind, index, scope, {
                  method: req.method,
                  url: req.url,
                  bytes,
                  headers: { "content-type": req.headers.get("content-type") ?? "" },
                })
              },
            })
            break
          default:
            throw Error("Unknown plugin registration")
        }
      }
    },
    async start() {
      await worker!.call("start")
    },
    async stop() {
      try {
        await worker?.call("stop")
      } finally {
        worker?.terminate()
      }
    },
  }
}
