import { resilientFetch } from "./resilience"
import { isolated } from "./sandbox"
import type { Validators } from "./records"
import type { RuntimeEntry } from "./plugins"
import { resolve } from "node:path"
import type { Config } from "@vernjs/sdk"
import { platform, loadApplication } from "./index"

type Graph = Record<string, { kind: string; port: number }>
const host = process.env.VERN_HOST || "127.0.0.1"
function serve(port: number, handler: (req: Request) => Response | Promise<Response>) {
  const server = Bun.serve({ port, hostname: host, fetch: handler })
  console.log("Listening on " + server.url)
  return server
}
export function serveData(
  config: Config,
  name: string,
  port: number,
  validate: (data: Readonly<Record<string, unknown>>) => unknown,
) {
  const engine = platform(config, process.env, { [name]: validate })
  serve(port, (req) => {
    const path = new URL(req.url).pathname
    if (path !== "/healthz" && !new RegExp("^/api/data/[a-z0-9-]+/" + name + "(?:/[^/]+)?$").test(path))
      return new Response(null, { status: 404 })
    return engine.app.fetch(req)
  })
}
type RuntimeSource = Omit<RuntimeEntry, "load"> & { entry: string }
async function gateway(
  config: Config,
  graph: Graph,
  sources: RuntimeSource[],
  loadValidators?: () => Promise<Validators>,
) {
  const upstream = resilientFetch()
  const engine = platform(config, process.env, await loadValidators?.(), await loadApplication(config))
  const { app } = engine
  try {
    await engine.startPlugins(
      sources.map((source) => ({
        ...source,
        load: () => isolated(source),
      })),
    )
    const first = Object.keys(config.applications)[0]
    const server = serve(config.port, async (req) => {
      const url = new URL(req.url)
      const web = url.pathname.match(/^\/apps\/([a-z0-9-]+)(?:\/|$)/)
      const data = url.pathname.match(/^\/api\/data\/[a-z0-9-]+\/([a-z0-9-]+)(?:\/|$)/)
      if (url.pathname === "/" && first)
        return new Response(null, {
          status: 302,
          headers: { location: "/apps/" + first + "/" + url.search },
        })
      const key = (web || data)?.[1]
      if (!key)
        return url.pathname.startsWith("/api/data/")
          ? new Response(null, { status: 404 })
          : app.fetch(req)
      const unit = graph[key]
      if (!unit || unit.kind !== (web ? "app" : "service")) return new Response(null, { status: 404 })
      const hostname = process.env.VERN_COMPOSE === "1" ? unit.kind + "-" + key : "127.0.0.1"
      const target = "http://" + hostname + ":" + unit.port + url.pathname + url.search
      const headers = new Headers(req.headers)
      for (const name of [
        "host",
        "connection",
        "content-length",
        "transfer-encoding",
        "forwarded",
        "x-forwarded-host",
        "x-forwarded-proto",
        "x-forwarded-for",
      ])
        headers.delete(name)
      if (web) {
        headers.delete("cookie")
        headers.delete("authorization")
      }
      try {
        return await upstream(target, {
          method: req.method,
          headers,
          body: req.body,
          redirect: "manual",
          decompress: false,
          signal: req.signal,
        })
      } catch {
        return Response.json({ error: "Upstream unavailable" }, { status: 502 })
      }
    })
    async function shutdown() {
      process.off("SIGINT", shutdown)
      process.off("SIGTERM", shutdown)
      await server.stop()
      await engine.close()
    }
    process.once("SIGINT", shutdown)
    process.once("SIGTERM", shutdown)
  } catch (error) {
    await engine.close()
    throw error
  }
}
async function startWeb(key: string, port: number) {
  const dir = resolve("apps", key, "dist")
  const entry = await import(dir + "/server/server.js")
  const base = "/apps/" + key + "/"
  serve(port, async (req) => {
    const path = new URL(req.url).pathname
    if (path === "/healthz") return Response.json({ ok: true })
    if (!path.startsWith(base)) return new Response(null, { status: 404 })
    const asset = path.slice(base.length)
    if (asset && /^[a-zA-Z0-9_./-]+$/.test(asset) && !asset.includes("..")) {
      const file = Bun.file(dir + "/client/" + asset)
      if (await file.exists()) return new Response(file)
    }
    return entry.default.fetch(req)
  })
}
export async function runCluster(
  config: Config,
  graph: Graph,
  [mode, name]: string[],
  sources: RuntimeSource[] = [],
  loadValidators?: () => Promise<Validators>,
) {
  const units = Object.keys(graph)
  if (mode === "build") {
    if (name && !config.applications[name]) throw Error("Unknown app")
    for (const key of name ? [name] : Object.keys(config.applications)) {
      const cwd = resolve("apps", key)
      for (const command of [
        [process.execPath, resolve("node_modules/vite/bin/vite.js"), "build"],
        [resolve("node_modules/.bin/tsc"), "--noEmit", "-p", "tsconfig.json"],
      ]) {
        const child = Bun.spawn(command, { cwd, stdout: "inherit", stderr: "inherit" })
        if (await child.exited) throw Error("Build failed: " + key)
      }
    }
    return
  }
  const worker = config.application?.worker
  if (mode === "worker" && worker) {
    const { drainEvents } = platform(config, process.env, {}, await loadApplication(config))
    const { default: handle } = await import(resolve("src/events.ts"))
    if (typeof handle !== "function") throw Error("Expected default event handler")
    while (true) {
      try {
        await drainEvents(handle)
      } catch (e) {
        console.error("Event batch failed", e)
      }
      await Bun.sleep(3000)
    }
  }
  if (mode === "gateway") return gateway(config, graph, sources, loadValidators)
  if (mode === "unit") {
    if (!units.includes(name)) throw Error("Unknown unit")
    if (graph[name].kind === "app") return startWeb(name, graph[name].port)
    return import(resolve("services", name, "server.ts"))
  }
  if (mode !== "all") throw Error("Expected build, all, gateway or unit NAME")
  const children: Bun.Subprocess[] = []
  let closing = false
  function stop() {
    closing = true
    for (const child of children) if (child.exitCode === null) child.kill()
  }
  process.once("SIGINT", stop)
  process.once("SIGTERM", stop)
  try {
    const commands = [...units.map((key) => ["unit", key]), ...(worker ? [["worker"]] : [])]
    for (const args of [...commands, ["gateway"]]) {
      children.push(
        Bun.spawn([process.execPath, ".vern/run.ts", ...args], {
          stdout: "inherit",
          stderr: "inherit",
        }),
      )
    }
    for (const [index, args] of commands.entries())
      void children[index].exited.then((code) => {
        if (!closing)
          console.error(
            args.join(" ") +
              " stopped (" +
              code +
              "). Restart using bun .vern/run.ts " +
              args.join(" "),
          )
      })
    const code = await children[children.length - 1].exited
    if (!closing) process.exitCode = code || 1
  } finally {
    stop()
    await Promise.all(children.map((p) => p.exited))
  }
}
