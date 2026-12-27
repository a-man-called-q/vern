import { test, expect } from "bun:test"
import { platform } from "../packages/runtime/src"
import { version, create, initial, inspect, plan, json, doctor } from "../packages/core/src"
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, symlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { server } from "../packages/mcp/src"
function fixture() {
  const dir = mkdtempSync(tmpdir() + "/vern-test-")
  create(dir, initial("demo", "saas"))
  return dir
}
for (const driver of ["sqlite", "postgres"] as const) {
  if (driver === "postgres" && !process.env.VERN_TEST_POSTGRES) continue
  test(
    driver + " access is scoped to the selected organization and re-evaluated after revocation",
    async () => {
      const origin = "http://localhost:3000"
      const engine = platform(initial("demo", "saas", driver), {
        DATABASE_URL: process.env.VERN_TEST_POSTGRES,
        SQLITE_PATH: ":memory:",
        BETTER_AUTH_SECRET: crypto.randomUUID(),
      })
      await engine.migrate()
      await engine.migrate()
      const email = crypto.randomUUID() + "@example.com",
        password = "some.long.pass.123"
      await engine.account(email, password)
      await engine.assign("alpha", email, ["operator", "viewer"])
      await engine.assign("beta", email, ["viewer"])
      let cookie = ""
      const request = (path: string, method = "GET", body?: unknown, source = origin) =>
        engine.app.request(origin + "/api/" + path, {
          method,
          headers: { cookie, origin: source, "content-type": "application/json" },
          body: JSON.stringify(body),
        })
      const token = await engine.invite("alpha", crypto.randomUUID() + "@example.com", ["viewer"])
      expect((await request("accept", "POST", { token, password })).status).toBe(200)
      expect((await request("accept", "POST", { token, password })).status).toBe(400)
      expect((await request("me")).status).toBe(401)
      const res = await request("auth/sign-in/email", "POST", { email, password })
      expect(res.status).toBe(200)
      cookie = res.headers.get("set-cookie")!.split(";")[0]
      const me = (await (await request("me")).json()) as any
      expect(me.apps.map((a: any) => a.name).sort()).toEqual(["portal", "portal", "tenant-admin"])
      const data = { title: "Box", quantity: 2 }
      const a = "data/alpha/orders",
        b = "data/beta/orders"
      expect((await request(a, "POST", data, "https://other.invalid")).status).toBe(403)
      expect((await request(a, "POST", {})).status).toBe(400)
      const { id } = (await (await request(a, "POST", data)).json()) as any
      expect(id).toBeString()
      expect((await request(b, "POST", data)).status).toBe(403)
      expect(await (await request(b)).json()).toEqual([])
      expect((await request("members/alpha", "POST", { email, roles: ["owner"] })).status).toBe(403)
      await engine.assign("beta", email, ["owner"])
      expect((await request(b + "/" + id, "DELETE")).status).toBe(404)
      expect((await request(a + "/" + id, "PUT", data)).status).toBe(200)
      await engine.assign("alpha", email, [])
      expect((await request(a)).status).toBe(403)
      expect((await request("auth/sign-out", "POST", {})).status).toBe(200)
      expect((await request("me")).status).toBe(401)
      await engine.close()
    },
  )
}
for (const kind of ["saas", "minimal", "internal", "api"] as const)
  test(kind + " is idempotent", () => {
    const root = mkdtempSync(tmpdir() + "/vern-test-")
    create(root, initial("demo", kind))
    expect(doctor(root).ok).toBeTrue()
    expect(plan(root).paths).toEqual([])
    expect(() => create(root, initial("demo", kind))).toThrow()
  })
test("plugin, generator, grant, link, drift, stale plan and safe removal", () => {
  const root = fixture()
  mkdirSync(root + "/plugins")
  const save = (value: unknown) => writeFileSync(root + "/plugins/catalog.json", json(value))
  const manifest = {
    id: "catalog",
    version: "1.0.0",
    sdk: 1,
    description: "catalog",
    generators: { item: { fields: { title: "string" } } },
  }
  save({ ...manifest, requires: ["missing@1"] })
  expect(() => plan(root, { op: "add", plugin: "catalog" })).toThrow()
  save({ ...manifest, provides: ["database.sql@1"] })
  expect(() => plan(root, { op: "add", plugin: "catalog" })).toThrow()
  save(manifest)
  plan(root, { op: "add", plugin: "catalog" }).apply()
  save({ ...manifest, version: "1.1.0", migrations: [{ version: "1.1.0", notice: "new catalog" }] })
  expect(() => plan(root)).toThrow()
  const upgrade = plan(root, { op: "upgrade" })
  expect(upgrade.notes).toHaveLength(1)
  upgrade.apply()
  const p = plan(root, { op: "generate", kind: "service", using: "item", name: "warehouse" })
  expect(inspect(root).view.services.warehouse).toBeUndefined()
  p.apply()
  expect(() => p.apply()).toThrow()
  plan(root, { op: "link", app: "portal", service: "warehouse" }).apply()
  plan(root, { op: "grant", role: "viewer", permissions: ["warehouse:read"] }).apply()
  plan(root, { op: "remove", plugin: "catalog" }).apply()
  expect(inspect(root).view.services.warehouse.fields.title).toBe("string")
  writeFileSync(root + "/moon.yml", "local edit")
  expect(() => plan(root)).toThrow()
})
test("MCP plans and applies a typed change, read-only transport excludes writes", async () => {
  const root = fixture()
  for (const write of [false, true]) {
    const [a, b] = InMemoryTransport.createLinkedPair()
    const svc = server(root, write)
    await svc.connect(b)
    const client = new Client({ name: "integration", version: "1" })
    await client.connect(a)
    const tools = await client.listTools()
    expect(tools.tools.some((t) => t.name === "vern_apply")).toBe(write)
    const operation = { op: "generate", kind: "service", name: "billing" }
    const result = await client.callTool({ name: "vern_plan", arguments: { operation } })
    const digest = JSON.parse((result.content as any)[0].text).digest
    expect(digest).toBeString()
    if (write) {
      expect(
        (await client.callTool({ name: "vern_apply", arguments: { operation, digest: "bad" } }))
          .isError,
      ).toBeTrue()
      await client.callTool({ name: "vern_apply", arguments: { operation, digest } })
      expect(doctor(root).services).toContain("billing")
    }
    await client.close()
  }
})
test("upgrade changes package pins, preserves user modules and blocks incompatible upgrades", () => {
  const root = fixture()
  const statePath = root + "/.vern/state.json"
  const state = JSON.parse(readFileSync(statePath, "utf8"))
  const path = root + "/apps/portal/index.tsx"
  writeFileSync(path, "// custom screen")
  const pkg = JSON.parse(readFileSync(root + "/package.json", "utf8"))
  pkg.dependencies["@vernjs/runtime"] = "0.9.0"
  writeFileSync(root + "/package.json", json(pkg))
  writeFileSync(statePath, json({ ...state, version: "0.9.0" }))
  expect(() => plan(root)).toThrow()
  plan(root, { op: "upgrade" }).apply()
  expect(JSON.parse(readFileSync(root + "/package.json", "utf8")).dependencies["@vernjs/runtime"]).toBe(
    version,
  )
  expect(readFileSync(path, "utf8")).toBe("// custom screen")
  writeFileSync(statePath, json({ ...state, version: "2.0.0" }))
  expect(() => plan(root, { op: "upgrade" })).toThrow()
})
test("plugin manifests cannot follow symlinks or override role scopes", () => {
  const dir = fixture()
  mkdirSync(dir + "/plugins")
  symlinkSync(dir + "/vern.json", dir + "/plugins/link.json")
  expect(() => plan(dir, { op: "add", plugin: "link" })).toThrow("Symlink")
  expect(() =>
    plan(dir, { op: "grant", role: "viewer", permissions: ["organizations:manage"] }),
  ).toThrow()
  expect(() => plan(dir, { op: "link", app: "portal", service: "no-such-service" })).toThrow()
})

test("process routing survives planning and protects customized files on removal", () => {
  const dir = fixture()
  const graph = () => JSON.parse(readFileSync(dir + "/.vern/processes.json", "utf8"))
  expect(graph().orders).toEqual({ kind: "service", port: 3004 })
  expect(graph().portal.kind).toBe("app")
  mkdirSync(dir + "/plugins", { recursive: true })
  writeFileSync(dir + "/plugins/catalog.json", readFileSync("examples/catalog.json"))
  plan(dir, { op: "add", plugin: "catalog" }).apply()
  const route = dir + "/apps/inventory/src/routes/index.tsx"
  writeFileSync(route, "// customized")
  expect(() => plan(dir, { op: "remove", plugin: "catalog" })).toThrow("Managed file changed")
  expect(readFileSync(route, "utf8")).toBe("// customized")
  expect(graph().inventory.kind).toBe("app")
})
test("refuse to plan process ports outside the TCP range", () => {
  const dir = fixture()
  const config = initial("demo", "saas")
  writeFileSync(dir + "/vern.json", json({ ...config, port: 65535 }))
  expect(() => plan(dir, { op: "sync" })).toThrow("Port range")
})
