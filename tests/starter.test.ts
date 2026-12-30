import { test, expect } from "bun:test"
import { unlinkSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync, symlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { resolve } from "node:path"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { server } from "../packages/mcp/src"
import { localStarter, materialize, initial, plan, doctor, create } from "../packages/core/src"
import { scopedRoles } from "../packages/access/src"

const temp = () => mkdtempSync(resolve(tmpdir(), "vern-starter-"))
const base = initial("school", "saas")
const spec = {
  version: 1,
  presentation: {
    branding: { name: "Valley School", logo: "/apps/classes/school.svg" },
    home: { classes: { teacher: "attendance" } },
    resources: {
      attendance: { group: "Teaching", singular: "absence", fields: { date: { control: "date" } } },
    },
  },
  roles: { teacher: { scope: "organization", permissions: ["classes:open"] } },
  applications: { classes: { scope: "organization", links: [] } },
  services: {},
  application: {
    namespace: "school",
    screens: ["classes"],
    models: { absence: { student: "string" } },
    workflows: { absence: { pending: ["excuse"] } },
    permissions: ["excuse"],
  },
  files: ["src/application.ts", "apps/classes/index.tsx"],
}
test("local starter and MCP inspect application metadata without evaluating consumer code", async () => {
  const dir = temp()
  for (const file of spec.files) {
    const target = resolve(dir, "files", file)
    mkdirSync(resolve(target, ".."), { recursive: true })
    writeFileSync(target, 'throw Error("Do not execute during inspection")')
  }
  writeFileSync(dir + "/starter.json", JSON.stringify(spec))
  const root = temp()
  const child = Bun.spawnSync(
    [process.execPath, resolve("packages/create-vern/src/bin.ts"), "school", "--template", dir],
    { cwd: root },
  )
  expect(child.exitCode, child.stderr.toString()).toBe(0)
  const project = root + "/school"
  expect(doctor(project).ok).toBe(true)
  const presentation = () =>
    JSON.parse(readFileSync(project + "/apps/classes/src/presentation.json", "utf8"))
  expect(presentation()).toEqual(spec.presentation)
  const [a, b] = InMemoryTransport.createLinkedPair()
  await server(project).connect(b)
  const client = new Client({ name: "school", version: "1" })
  await client.connect(a)
  try {
    const res = await client.readResource({ uri: "vern://application" })
    const content = res.contents[0]
    if (!("text" in content)) throw Error("Expected JSON text")
    const data = JSON.parse(content.text)
    expect(data.application.models).toEqual(spec.application.models)
    expect(data.application.permissions).toEqual(["excuse"])
    expect(data.application.workflows).toEqual(spec.application.workflows)
    expect(data.entryPoints).toEqual(spec.files)
    expect(data.roles).toEqual(spec.roles)
  } finally {
    await client.close()
  }
  for (const file of spec.files) writeFileSync(project + "/" + file, "// custom " + file)
  for (const op of ["sync", "upgrade"] as const) plan(project, { op }).apply()
  for (const file of spec.files)
    expect(readFileSync(project + "/" + file, "utf8")).toBe("// custom " + file)
  expect(presentation()).toEqual(spec.presentation)
  const screen = spec.files[1]
  unlinkSync(project + "/" + screen)
  for (const op of ["sync", "upgrade"] as const) plan(project, { op }).apply()
  expect(doctor(project).missing).toContain(screen)
})
test("starter refuses traversal, links, reserved routes and managed files", () => {
  const invalid = (change: object) =>
    materialize(base, (path) =>
      path === "starter.json" ? JSON.stringify({ ...spec, ...change }) : "source",
    )
  expect(() => invalid({ files: ["../outside.ts"] })).toThrow()
  for (const logo of ["//example.org/logo", "/../private", "data:image/svg+xml,evil"])
    expect(() => invalid({ presentation: { branding: { name: "School", logo } } })).toThrow()
  expect(() => invalid({ application: { namespace: "auth" } })).toThrow()
  const dir = temp()
  writeFileSync(dir + "/starter.json", JSON.stringify(spec))
  symlinkSync(tmpdir(), dir + "/files")
  expect(() => localStarter(base, dir)).toThrow("symlink")
  const project = invalid({ files: [...spec.files, "apps/classes/src/router.tsx"] })
  expect(() => create(temp(), project.config, project)).toThrow("managed")
})
test("scope inheritance detects corrupt hierarchies and denies missing units", () => {
  const rights = scopedRoles(
    [
      { id: "a", parent: "b" },
      { id: "b", parent: "a" },
    ],
    [],
    [],
    [{ id: "owner" }],
  )
  expect(() => rights("a")).toThrow("hierarchy")
  expect(rights("missing")).toEqual([])
})
