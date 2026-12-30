import { test, expect } from "bun:test"
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { resolve } from "node:path"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { create, initial, inspect, plan, doctor } from "../packages/core/src"
import { server } from "../packages/mcp/src"
import { operation as schema } from "../packages/sdk/src"
import model from "../examples/purchasing/model.json"

function fixture() {
  const root = mkdtempSync(tmpdir() + "/vern-dim-")
  create(root, initial("erp", "minimal"))
  return root
}
const operation = { op: "import-dim" as const, model }

test("Dim CLI preview matches MCP and preserves tenant scope, grants and developer source", async () => {
  const root = fixture()
  const roles = inspect(root).view.roles
  const preview = Bun.spawnSync(
    [
      process.execPath,
      resolve("packages/cli/src/bin.ts"),
      "generate",
      "module",
      resolve("examples/purchasing/model.json"),
    ],
    { cwd: root },
  )
  expect(preview.exitCode).toBe(0)
  expect(inspect(root).view.services).toEqual({})
  const [a, b] = InMemoryTransport.createLinkedPair()
  await server(root, true).connect(b)
  const client = new Client({ name: "dim", version: "1" })
  await client.connect(a)
  try {
    const result = await client.callTool({ name: "vern_plan", arguments: { operation } })
    const digest = JSON.parse((result.content as any)[0].text).digest
    expect(preview.stdout.toString()).toContain(digest)
    const applied = await client.callTool({ name: "vern_apply", arguments: { operation, digest } })
    expect(applied.isError).toBeFalsy()
    const { view } = inspect(root)
    expect(view.roles).toEqual(roles)
    expect(view.services.purchases.fields).toEqual({
      supplier: "string",
      weight: "number",
      received: "boolean",
    })
    expect(view.applications.purchasing).toEqual({ scope: "organization", links: ["purchases"] })
    expect(doctor(root).ok).toBeTrue()
    const path = root + "/services/purchases/index.ts"
    writeFileSync(path, "export default () => true")
    expect(plan(root, schema.parse(operation)).paths).toEqual([])
    expect(readFileSync(path, "utf8")).toBe("export default () => true")
    const changed = structuredClone(operation)
    changed.model.elements.find((e) => e.fields)!.fields![0].type.primitive = "bool"
    expect(() => plan(root, schema.parse(changed))).toThrow("Conflicting service")
  } finally {
    await client.close()
  }
})

test("Dim rejects lossy types, ambiguous records, invalid links and unsupported versions before writes", () => {
  const root = fixture()
  const attempt = (edit: (m: typeof model) => void) => {
    const copy = structuredClone(model)
    edit(copy)
    return () => plan(root, schema.parse({ ...operation, model: copy }))
  }
  expect(
    attempt((m) => {
      m.version = "0.7"
    }),
  ).toThrow()
  expect(
    attempt((m) => {
      m.elements.find((e) => e.fields)!.fields![0].type.primitive = "decimal"
    }),
  ).toThrow("Unsupported Dim field")
  expect(
    attempt((m) =>
      m.elements.push({ ...m.elements.find((e) => e.fields)!, id: "erp.purchases.other" }),
    ),
  ).toThrow("one non-empty")
  expect(
    attempt((m) => {
      m.relations = []
    }),
  ).toThrow("direct Dim call")
  expect(
    attempt((m) => {
      m.elements.find((e) => e.fields)!.fields![0].id = "../escape"
    }),
  ).toThrow()
  expect(inspect(root).view.services).toEqual({})
})

test.skipIf(!Bun.which("dim"))("Dim source matches the checked-in compiler output", () => {
  const parsed = Bun.spawnSync(["dim", "parse", "examples/purchasing/main.dim"])
  expect(parsed.exitCode).toBe(0)
  expect(JSON.parse(parsed.stdout.toString())).toEqual(model)
})
