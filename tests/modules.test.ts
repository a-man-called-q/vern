import { test, expect } from "bun:test"
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { definePlugin, resolvePlugins, dependents, planModuleChange } from "@vernjs/sdk"
import { create, plan, initial, inspect, doctor } from "../packages/core/src"
import { platform } from "../packages/runtime/src"
import { objectStorage } from "../packages/runtime/src/storage"
import { resilientFetch } from "../packages/runtime/src/resilience"
import expenses from "../examples/expenses.json"

function plugin(id: string, extra: object = {}) {
  return definePlugin({
    id,
    version: "1.0.0",
    description: id,
    sdk: 1,
    provides: [id + "@1"],
    ...extra,
  })
}
test("resolver orders optional providers, rejects cycles and reports only required dependents", () => {
  const a = plugin("a"),
    b = plugin("b", { requires: ["a@1"] }),
    c = plugin("c", { requires: ["b@1"] }),
    d = plugin("d", { optional: ["a@1", "missing@1"] })
  const result = resolvePlugins([d, c, b, a])
  expect(result.ordered.map((p) => p.id)).toEqual(["a", "d", "b", "c"])
  expect(dependents(result.dependencies, "a")).toEqual(["b", "c"])
  expect(() => resolvePlugins([a, plugin("x", { conflicts: ["a@1"] })])).toThrow("conflicts")
  expect(() => resolvePlugins([plugin("a", { optional: ["b@1"] }), b])).toThrow("a -> b -> a")
})
function fixture() {
  const root = mkdtempSync(tmpdir() + "/vern-modules-")
  create(root, initial("sample", "saas"))
  mkdirSync(root + "/plugins")
  const plugins = [
    expenses,
    plugin("insights", {
      tenant: { plans: ["pro"] },
      requires: ["expenses@1"],
      runtime: {
        actions: ["view"],
        subscriptions: ["records.created"],
        access: { events: ["records.created"], database: ["claims:read"] },
      },
      roles: { analyst: { scope: "organization", permissions: ["insights:run-view"] } },
    }),
  ]
  mkdirSync(root + "/src/plugins")
  writeFileSync(root + "/src/plugins/insights.ts", "export default {}")
  for (const p of plugins) {
    writeFileSync(root + "/plugins/" + p.id + ".json", JSON.stringify(p))
    plan(root, { op: "add", plugin: p.id }).apply()
  }
  return { root, config: inspect(root).view }
}
test("module planning, workspace removal and architecture diagnostics", () => {
  const { root, config } = fixture()
  expect(() => plan(root, { op: "remove", plugin: "expenses" })).toThrow("insights")
  const state = { plan: "pro", settings: {}, revision: 0 }
  const next = planModuleChange(config, state, "insights", true)
  expect(next.changes).toEqual(["expenses", "insights"])
  expect(
    planModuleChange(config, { ...state, settings: next.settings }, "expenses", false).blockedBy,
  ).toEqual(["insights"])
  expect(doctor(root, true).violations).toEqual([])
  mkdirSync(root + "/services/claims/domain")
  writeFileSync(
    root + "/services/claims/domain/bad.ts",
    'import {Hono} from "hono"; export const app=new Hono()',
  )
  expect(doctor(root, true).ok).toBeFalse()
})
test("tenant preview, approval, audit, metrics, durable delivery and suspension", async () => {
  const { config } = fixture()
  config.plugins.push("observer")
  config.roles.owner.permissions.push("observer:run-view")
  config.subscriptions!.push({ plugin: "observer", event: "records.created" })
  const url = process.env.VERN_MODULE_POSTGRES
  if (url) config.database = "postgres"
  const engine = platform(config, {
    DATABASE_URL: url,
    SQLITE_PATH: ":memory:",
    BETTER_AUTH_SECRET: crypto.randomUUID(),
  })
  const delivered = Promise.withResolvers<string>()
  const retry = Promise.withResolvers<void>(),
    received: string[] = [],
    attempts: string[] = []
  try {
    await engine.migrate()
    await engine.startPlugins([
      {
        id: "observer",
        actions: ["view"],
        env: [],
        access: {
          database: ["claims:read"],
          events: ["records.created"],
          tools: [],
          network: [],
          services: [],
        },
        load: async () => ({
          id: "observer",
          setup(ctx) {
            ctx.events.on("records.created", "view", (_, event) => {
              attempts.push((event as { event: string }).event)
              if (attempts.length === 1) throw Error("temporary")
              retry.resolve()
            })
          },
        }),
      },
      {
        id: "insights",
        actions: ["view"],
        env: [],
        access: {
          database: ["claims:read"],
          tools: [],
          events: ["records.created"],
          services: [],
          network: [],
        },
        load: async () => ({
          id: "insights",
          setup(ctx) {
            ctx.events.on("records.created", "view", (scope, event) => {
              received.push((event as { event: string }).event)
              delivered.resolve(scope.tenant)
            })
            ctx.route("GET", "/info", { action: "view", handler: () => Response.json(true) })
          },
        }),
      },
    ])
    async function session(name: string, roles: string[], admin = false) {
      const email = name + "@example.org",
        password = crypto.randomUUID(),
        origin = "http://localhost:3000"
      await engine.account(email, password)
      for (const tenant of ["alpha", "beta"]) await engine.assign(tenant, email, roles)
      if (admin) await engine.assign("", email, ["admin"])
      let cookie = ""
      const request = (path: string, body?: unknown, method = body ? "POST" : "GET") =>
        engine.app.request(origin + "/api/" + path, {
          method,
          headers: { cookie, origin, "content-type": "application/json" },
          body: JSON.stringify(body),
        })
      const token = await request("auth/sign-in/email", { email, password })
      cookie = token.headers.get("set-cookie")!.split(";")[0]
      return request
    }
    const owner = await session("owner", ["owner", "claimant", "analyst", "reviewer"])
    const admin = await session("admin", ["reviewer"], true)
    const viewer = await session("viewer", ["viewer"])
    const endpoint = "modules/alpha"
    const change = { module: "insights", enabled: true }
    expect((await viewer(endpoint, change)).status).toBe(403)
    expect((await owner(endpoint, change)).status).toBe(409)
    expect((await owner(endpoint, { plan: "pro" })).status).toBe(403)
    async function apply(request: typeof owner, payload: object) {
      const preview = (await (await request(endpoint, payload)).json()) as any
      const submit = () => request(endpoint, { ...payload, digest: preview.digest, apply: true })
      expect((await submit()).status).toBe(200)
      expect((await submit()).status).toBe(409)
      return preview
    }
    await apply(admin, { plan: "pro" })
    expect((await owner("plugins/alpha/insights/info")).status).toBe(403)
    expect((await apply(owner, change)).changes).toHaveLength(2)
    expect((await owner("plugins/alpha/insights/info")).status).toBe(200)
    expect((await owner(endpoint, { module: "expenses", enabled: false })).status).toBe(409)
    expect((await owner("data/beta/claims")).status).toBe(403)
    const data = { title: "Travel", amount: 200 }
    const { id } = (await (await owner("data/alpha/claims", data)).json()) as any
    expect(id).toBeString()
    expect(await delivered.promise).toBe("alpha")
    const route = "approval/alpha/claims/" + id
    expect((await owner(route, { action: "submit", revision: 0 })).status).toBe(200)
    expect((await owner(route, { action: "approve", revision: 1 })).status).toBe(403)
    expect((await admin(route, { action: "reject", revision: 1 })).status).toBe(400)
    expect((await admin(route, { action: "approve", revision: 1 })).status).toBe(200)
    expect((await admin(route, { action: "approve", revision: 1 })).status).toBe(409)
    expect((await owner("data/alpha/claims/" + id, data, "PUT")).status).toBe(404)
    expect(await (await owner("analytics/alpha")).json()).toMatchObject([{ value: 200 }])
    expect(await (await owner("analytics/beta")).json()).toEqual([])
    expect(await (await owner("notifications/alpha")).json()).toHaveLength(2)
    expect(await (await admin("notifications/alpha")).json()).toEqual([])
    expect((await viewer("audit/alpha")).status).toBe(403)
    expect(await (await admin("audit/alpha")).json()).toHaveLength(5)
    await retry.promise
    expect(received).toHaveLength(1)
    expect(attempts).toEqual([received[0], received[0]])
    await apply(admin, { plan: "basic" })
    expect((await owner("plugins/alpha/insights/info")).status).toBe(403)
    await apply(admin, { status: "suspended" })
    expect((await owner("data/alpha/claims")).status).toBe(403)
    expect((await owner("plugins/alpha/insights/info")).status).toBe(403)
    expect((await owner("data/beta/orders")).status).toBe(200)
    await apply(admin, { status: "archived" })
    await apply(admin, { status: "deleted" })
    expect((await admin(endpoint, { status: "active" })).status).toBe(409)
  } finally {
    await engine.close()
  }
}, 10000)
test("local objects are isolated and deletes are idempotent", async () => {
  const storage = objectStorage({
    VERN_STORAGE: "local",
    VERN_STORAGE_DIR: mkdtempSync(tmpdir() + "/vern-objects-"),
  })!
  const a = storage("a", "agent", "user", "memo")
  await a.put(new Uint8Array([1]))
  expect((await a.get())?.[0]).toBe(1)
  expect(await storage("b", "agent", "user", "memo").get()).toBeNull()
  await a.delete()
  await a.delete()
  expect(await a.get()).toBeNull()
})
test("circuit short circuits and sends only one recovery probe, writes never retry", async () => {
  let time = 0,
    calls = 0
  const call = resilientFetch(
    async () => {
      calls++
      return new Response(null, { status: time ? 200 : 503 })
    },
    () => time,
  )
  for (let i = 0; i < 4; i++) await call("https://example.org", { method: "POST" })
  expect(calls).toBe(4)
  expect((await call("https://example.org")).status).toBe(503)
  time = 6000
  expect(
    (await Promise.all([call("https://example.org"), call("https://example.org")])).map(
      (r) => r.status,
    ),
  ).toEqual([200, 503])
  expect(calls).toBe(5)
})

if (process.env.VERN_TEST_S3_MOCK === "1")
  test("S3-compatible object storage uses tenant and user namespaces", async () => {
    const objects = new Map<string, ArrayBuffer>()
    const mock = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(req) {
        const key = new URL(req.url).pathname
        if (!req.headers.has("authorization")) return new Response(null, { status: 403 })
        if (req.method === "PUT") {
          objects.set(key, await req.arrayBuffer())
          return new Response(null, { headers: { etag: '"test"' } })
        }
        if (req.method === "DELETE") {
          objects.delete(key)
          return new Response(null, { status: 204 })
        }
        const bytes = objects.get(key)
        if (!bytes) return new Response(null, { status: 404 })
        return new Response(req.method === "HEAD" ? null : bytes, {
          headers: {
            "content-length": String(bytes.byteLength),
            "last-modified": new Date().toUTCString(),
          },
        })
      },
    })
    try {
      const store = objectStorage({
        VERN_STORAGE: "s3",
        VERN_S3_ENDPOINT: mock.url.origin,
        VERN_S3_BUCKET: "test-bucket",
        VERN_S3_ACCESS_KEY: "test",
        VERN_S3_SECRET_KEY: "test",
        VERN_S3_REGION: "us-east-1",
      })!
      const a = store("acme", "chat", "user", "file")
      await a.put(new Uint8Array([1, 2]))
      expect(await a.get()).toEqual(new Uint8Array([1, 2]))
      expect(await store("beta", "chat", "user", "file").get()).toBeNull()
      expect(await store("acme", "chat", "other", "file").get()).toBeNull()
      await a.delete()
      expect(objects.size).toBe(0)
    } finally {
      mock.stop(true)
    }
  })
