import { test, expect } from "bun:test"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { initial, create, plan, inspect } from "../packages/core/src"
import { platform } from "../packages/runtime/src"
import { defineRuntimePlugin, type RuntimeScope } from "@vernjs/sdk"
import manifest from "../examples/ai-agent/ai-agent.json"

test("planning requires a local entry, never executes it, detects stale code and retains source", () => {
  const root = mkdtempSync(tmpdir() + "/vern-runtime-")
  create(root, initial("sample", "minimal"))
  mkdirSync(root + "/plugins")
  mkdirSync(root + "/src/plugins")
  const file = root + "/src/plugins/ai-agent.ts"
  writeFileSync(root + "/plugins/ai-agent.json", JSON.stringify(manifest))
  const add = () => plan(root, { op: "add", plugin: "ai-agent" })
  expect(add).toThrow("Missing runtime")
  writeFileSync(file, "throw Error('never load')")
  const old = add()
  writeFileSync(file, "throw Error('changed')")
  expect(() => old.apply()).toThrow("Stale plan")
  add().apply()
  expect(inspect(root).view.roles["chat-user"].permissions).toEqual(["ai-agent:run-chat"])
  expect(plan(root).paths).toEqual([])
  expect(() =>
    plan(root, { op: "grant", role: "chat-user", permissions: ["ai-agent:run-other"] }),
  ).toThrow()
  plan(root, { op: "remove", plugin: "ai-agent" }).apply()
  expect(readFileSync(file, "utf8")).toContain("changed")
  expect(readFileSync(root + "/.vern/run.ts", "utf8")).not.toContain("ai-agent")
})

test("runtime enforces grants, isolates storage, calls services, runs jobs and shuts down in reverse", async () => {
  const config = initial("sample", "saas")
  config.plugins.push("agent", "audit")
  config.roles.chat = { scope: "organization", permissions: ["agent:run-chat", "audit:run-log"] }
  const engine = platform(
    config,
    { SQLITE_PATH: ":memory:", BETTER_AUTH_SECRET: crypto.randomUUID(), TOKEN: "demo" },
    { orders: (r) => ({ ...r, title: "validated" }) },
  )
  const log: string[] = []
  const job = Promise.withResolvers<string>()
  let captured: RuntimeScope | undefined
  const audit = defineRuntimePlugin({
    id: "audit",
    setup(ctx) {
      ctx.tools.register(
        { name: "time", description: "time", parameters: { type: "object" } },
        "log",
        (scope) => scope.tenant,
      )
      ctx.tools.register(
        { name: "private", description: "private", parameters: { type: "object" } },
        "log",
        () => null,
      )
      ctx.services.provide("echo", "log", (scope, data) => [scope.tenant, data])
      ctx.events.on("agent.created", "log", (scope) => log.push(scope.tenant))
    },
    start() {
      log.push("start audit")
    },
    stop() {
      log.push("stop audit")
    },
  })
  const agent = defineRuntimePlugin({
    id: "agent",
    setup(ctx) {
      expect(ctx.env).toEqual({ TOKEN: "demo" })
      ctx.jobs.register("check", "chat", (scope) => job.resolve(scope.tenant))
      ctx.route("POST", "/chat", {
        action: "chat",
        async handler(scope) {
          captured ??= scope
          await scope.db.create("orders", { title: "abc", quantity: 1 })
          await scope.storage.put("memo", new Uint8Array([42]))
          await scope.events.emit("created", {})
          await scope.jobs.enqueue("check", {})
          return Response.json(await scope.services.call("audit", "echo", true))
        },
      })
      ctx.route("GET", "/info", {
        action: "chat",
        async handler(scope) {
          return Response.json([(await scope.storage.get("memo"))?.[0], await scope.db.list("orders")])
        },
      })
    },
    start() {
      log.push("start agent")
    },
    stop() {
      log.push("stop agent")
    },
  })
  try {
    await engine.migrate()
    await engine.startPlugins(
      [audit, agent].map((p) => ({
        id: p.id,
        actions: [p === audit ? "log" : "chat"],
        env: ["TOKEN"],
        access: {
          database: ["orders:create", "orders:read"],
          tools: ["audit.time"],
          network: [],
          events: ["agent.created"],
          services: ["audit.echo"],
        },
        load: async () => p,
      })),
    )
    const email = "test@example.org",
      password = crypto.randomUUID()
    await engine.account(email, password)
    await engine.assign("alpha", email, ["owner", "chat"])
    await engine.assign("beta", email, ["viewer"])
    const origin = "http://localhost:3000"
    let cookie = ""
    const call = (path: string, method = "GET", source = origin, body?: unknown) =>
      engine.app.request(origin + "/api/" + path, {
        method,
        headers: { origin: source, cookie, "content-type": "application/json" },
        body: JSON.stringify(body),
      })
    const chat = "plugins/alpha/agent/chat",
      info = "plugins/alpha/agent/info"
    expect((await call(chat, "POST")).status).toBe(401)
    cookie = (await call("auth/sign-in/email", "POST", origin, { email, password })).headers
      .get("set-cookie")!
      .split(";")[0]
    expect((await call(chat, "POST", "http://other.invalid")).status).toBe(403)
    expect((await call("plugins/beta/agent/info")).status).toBe(403)
    expect(await (await call(chat, "POST")).json()).toEqual(["alpha", true])
    expect((await captured!.tools.list()).map((t) => t.name)).toEqual(["audit.time"])
    expect(await captured!.tools.call("audit.time", {})).toBe("alpha")
    await expect(captured!.tools.call("audit.private", {})).rejects.toThrow()
    expect(await job.promise).toBe("alpha")
    expect(await (await call(info)).json()).toMatchObject([42, [{ data: { title: "validated" } }]])
    await engine.assign("beta", email, ["viewer", "chat"])
    expect((await call("plugins/beta/agent/chat", "POST")).status).toBe(403)
    expect(await (await call("plugins/beta/agent/info")).json()).toEqual([null, []])
    await engine.assign("alpha", email, [])
    expect((await call(info)).status).toBe(403)
    await expect(captured!.tools.call("audit.time", {})).rejects.toThrow()
    expect(await captured!.permissions.has("orders:read")).toBe(false)
    await expect(captured!.storage.get("memo")).rejects.toThrow()
  } finally {
    await engine.close()
  }
  expect(log).toEqual(["start audit", "start agent", "alpha", "stop agent", "stop audit"])
})

test("invalid plugin registration aborts startup and cleans up", async () => {
  const config = initial("demo", "minimal")
  config.plugins.push("bad")
  const engine = platform(config, { SQLITE_PATH: ":memory:", BETTER_AUTH_SECRET: crypto.randomUUID() })
  let stopped = false
  try {
    await expect(
      engine.startPlugins([
        {
          id: "bad",
          actions: [],
          env: [],
          load: async () =>
            defineRuntimePlugin({
              id: "bad",
              setup(ctx) {
                ctx.route("GET", "/hello", { action: "undeclared", handler: () => new Response() })
              },
              stop() {
                stopped = true
              },
            }),
        },
      ]),
    ).rejects.toThrow("Undeclared")
    expect(stopped).toBeTrue()
  } finally {
    await engine.close()
  }
})

import { Database } from "bun:sqlite"
import { isolated } from "../packages/runtime/src/sandbox"

test("isolated plugin cannot read host files, cookies, env, processes, network or undeclared records", async () => {
  const config = initial("sample", "saas")
  config.plugins.push("probe")
  config.roles.probe = { scope: "organization", permissions: ["probe:run-test"] }
  const entry = mkdtempSync(tmpdir() + "/vern-probe-") + "/probe.ts"
  writeFileSync(
    entry,
    `export default {id:"probe",setup(ctx){
 ctx.route("GET","/test",{action:"test",async handler(scope,req){
  const result={}
  for(const name of ["net","read","write","env","run","ffi"])result[name]=(await Deno.permissions.query({name})).state
  result.cookie=req.headers.get("cookie")
  result.token=ctx.env.TOKEN
  result.hidden=ctx.env.BETTER_AUTH_SECRET??null
  try{await scope.db.list("orders");result.db=true}catch{result.db=false}
  return Response.json(result)
 }})
 }}`,
  )
  const engine = platform(config, {
    SQLITE_PATH: ":memory:",
    BETTER_AUTH_SECRET: crypto.randomUUID(),
    TOKEN: "selected",
  })
  try {
    await engine.migrate()
    const source = { id: "probe", actions: ["test"], entry, env: ["TOKEN"] }
    await engine.startPlugins([{ ...source, load: () => isolated(source) }])
    const email = "probe@example.org",
      password = crypto.randomUUID()
    await engine.account(email, password)
    await engine.assign("alpha", email, ["owner", "probe"])
    const origin = "http://localhost:3000"
    const auth = await engine.app.request(origin + "/api/auth/sign-in/email", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    })
    const cookie = auth.headers.get("set-cookie")!.split(";")[0]
    const res = await engine.app.request(origin + "/api/plugins/alpha/probe/test", {
      headers: { cookie },
    })
    const result = (await res.json()) as Record<string, unknown>
    for (const key of ["net", "read", "write", "env", "run", "ffi"])
      expect(result[key]).not.toBe("granted")
    expect(result).toMatchObject({ cookie: null, token: "selected", hidden: null, db: false })
  } finally {
    await engine.close()
  }
})

test("jobs survive restart, retry with stable IDs, fail after three attempts and respect revoked grants", async () => {
  const config = initial("sample", "minimal")
  config.plugins.push("work")
  config.roles.worker = { scope: "organization", permissions: ["work:run-task"] }
  const env = {
    SQLITE_PATH: mkdtempSync(tmpdir() + "/vern-jobs-") + "/jobs.sqlite",
    BETTER_AUTH_SECRET: crypto.randomUUID(),
  }
  const first = platform(config, env)
  const email = "jobs@example.org",
    password = crypto.randomUUID()
  const origin = "http://localhost:3000"
  const calls: string[] = []
  const plugin = defineRuntimePlugin({
    id: "work",
    setup(ctx) {
      ctx.jobs.register("send", "task", (scope, data) => {
        calls.push(scope.jobId!)
        if (data === "fail") throw Error("failure")
      })
      ctx.route("POST", "/queue", {
        action: "task",
        async handler(scope, req) {
          return Response.json({ id: await scope.jobs.enqueue("send", await req.json()) })
        },
      })
    },
  })
  const entries = [{ id: "work", env: [], actions: ["task"], load: async () => plugin }]
  let success = "",
    failure = "",
    revoked = ""
  try {
    await first.migrate()
    await first.account(email, password)
    for (const tenant of ["alpha", "beta", "gamma"]) await first.assign(tenant, email, ["worker"])
    const headers = { origin, "content-type": "application/json" }
    const auth = await first.app.request(origin + "/api/auth/sign-in/email", {
      method: "POST",
      headers,
      body: JSON.stringify({ email, password }),
    })
    const cookie = auth.headers.get("set-cookie")!.split(";")[0]
    await first.startPlugins(entries)
    async function submit(tenant: string, data: string) {
      const response = await first.app.request(origin + "/api/plugins/" + tenant + "/work/queue", {
        method: "POST",
        headers: { ...headers, cookie },
        body: JSON.stringify(data),
      })
      return ((await response.json()) as { id: string }).id
    }
    success = await submit("alpha", "send")
    failure = await submit("beta", "fail")
    revoked = await submit("gamma", "send")
    await first.assign("gamma", email, [])
  } finally {
    await first.close()
  }
  expect(calls).toEqual([])
  const db = new Database(env.SQLITE_PATH)
  const second = platform(config, env)
  try {
    await second.startPlugins(entries)
    const row = (tenant: string, key: string) =>
      db.query("SELECT state,failures FROM vern_jobs WHERE tenant=? AND job_id=?").get(tenant, key) as {
        state: string
        failures: string
      }
    for (let i = 0; i < 60; i++) {
      if (row("beta", failure).state === "failed" && row("gamma", revoked).state === "failed") break
      for (const tenant of ["beta", "gamma"])
        db.run("UPDATE vern_jobs SET due=0 WHERE tenant=? AND lease IS NULL AND state='queued'", [
          tenant,
        ])
      await Bun.sleep(50)
    }
    expect(row("alpha", success).state).toBe("done")
    expect(row("beta", failure).state).toBe("failed")
    expect(JSON.parse(row("beta", failure).failures)).toHaveLength(3)
    expect(row("gamma", revoked).state).toBe("failed")
    expect(calls.filter((k) => k === failure)).toHaveLength(3)
    expect(calls.filter((k) => k === success)).toHaveLength(1)
    expect(calls).not.toContain(revoked)
  } finally {
    await second.close()
    db.close()
  }
}, 10000)
