import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { version as current, platformPackages } from "../packages/core/src"
const cwd = resolve(process.argv[2])
let version = current.replace(/\d+$/, (v) => String(Number(v) + 1))
const blobs = new Map<string, Uint8Array>()
const metadata = new Map<string, object>()
const community = "@example/vern-plugin-audit"
function integrity(data: Uint8Array) {
  return "sha512-" + new Bun.CryptoHasher("sha512").update(data).digest("base64")
}
let corrupt = false,
  pluginVersion = "1.0.0"
const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch(req) {
    const path = decodeURIComponent(new URL(req.url).pathname.slice(1))
    if (path === "-/v1/search")
      return Response.json({ objects: [{ package: { name: community, version: "1.0.0" } }] })
    const name = path.replace(/^tgz\//, "")
    const bytes = blobs.get(name)
    if (!bytes) {
      if (
        path !== name ||
        name.startsWith("@vernjs/") ||
        !/^(@[a-z0-9.-]+\/)?[a-z0-9][a-z0-9._-]*$/.test(name)
      )
        return new Response("unknown", { status: 404 })
      // Bun resolves public dependencies of the simulated releases through the same registry.
      return fetch("https://registry.npmjs.org/" + name.replace("/", "%2F"), {
        headers: { accept: "application/vnd.npm.install-v1+json" },
        redirect: "error",
      })
    }
    if (path.startsWith("tgz/")) return new Response(corrupt ? "bad archive" : new Uint8Array(bytes))
    const v = name === community ? pluginVersion : version
    return Response.json({
      name,
      "dist-tags": { latest: v },
      versions: {
        [v]: {
          ...metadata.get(name),
          name,
          version: v,
          dist: { tarball: new URL("/tgz/" + name, req.url).href, integrity: integrity(bytes) },
        },
      },
    })
  },
})
async function cli(fail: boolean, ...args: string[]) {
  const child = Bun.spawn(
    [process.execPath, "node_modules/@vernjs/cli/src/bin.ts", ...args, "--registry", server.url.href],
    { cwd, stdout: "pipe", stderr: "pipe" },
  )
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  assert.equal(code === 0, !fail, args.join(" ") + " " + stderr + " " + stdout.slice(0, 300))
  return stdout + stderr
}
try {
  const onlyUpgrade = process.argv[3] === "--upgrade-only"
  if (!onlyUpgrade) {
    const starterName = "@example/field-service"
    const template = await new Bun.Archive(
      {
        "package/package.json": JSON.stringify({ name: starterName, version }),
        "package/starter.json": JSON.stringify({
          version: 1,
          applications: {},
          services: {},
          roles: {},
          files: ["src/field.ts"],
        }),
        "package/files/src/field.ts": "export const service = 'repairs'",
      },
      { compress: "gzip" },
    ).bytes()
    blobs.set(starterName, template)
    const init = ["init", "repairs", "--template", starterName]
    assert.match(await cli(true, ...init), /Review the starter/)
    assert.match(await cli(false, "review", starterName), /src\/field.ts/)
    await cli(false, ...init, "--trust", integrity(template), "--dry-run")
    assert(!(await Bun.file(cwd + "/repairs/vern.json").exists()))
    await cli(false, ...init, "--trust", integrity(template))
    assert.match(readFileSync(cwd + "/repairs/src/field.ts", "utf8"), /repairs/)
    const payload: Record<string, string> = {}
    for (const key of ["vern.json", "vern.mjs", "package.json"])
      payload["package/" + key] = readFileSync("examples/community/" + key, "utf8")
    payload["package/vern.json"] = JSON.stringify({
      ...JSON.parse(payload["package/vern.json"]),
      runtime: { actions: [] },
    })
    payload["package/runtime.mjs"] = "export default {id:'audit',setup(){}}"
    const plugin = await new Bun.Archive(payload, { compress: "gzip" }).bytes()
    blobs.set(community, plugin)
    assert.match(await cli(true, "install", community), /Executable plugin/)
    assert.match(await cli(false, "search", "audit"), /vern-plugin-audit/)
    assert.match(await cli(false, "review", community), /contribute/)
    const trusted = ["install", community, "--trust", integrity(plugin)]
    await cli(false, ...trusted)
    assert(!(await Bun.file(cwd + "/plugins/audit.json").exists()))
    await cli(false, ...trusted, "--apply")
    assert.equal(await Bun.file(cwd + "/src/plugins/audit.mjs").text(), payload["package/runtime.mjs"])
    assert.match(await cli(false, "inspect"), /install for sample/)
    pluginVersion = "1.1.0"
    for (const key of ["package/package.json", "package/vern.json"]) {
      payload[key] = JSON.stringify({ ...JSON.parse(payload[key]), version: pluginVersion })
    }
    const updated = await new Bun.Archive(payload, { compress: "gzip" }).bytes()
    blobs.set(community, updated)
    assert.match(await cli(true, ...trusted, "--apply"), /Executable plugin/)
    await cli(false, "install", community, "--trust", integrity(updated), "--apply")
    assert.match(await cli(false, "inspect"), /upgrade for sample/)
    await cli(false, "generate", "service", "audit-log", "--using", "event", "--apply")
    await cli(false, "remove", "audit", "--apply")
  }
  const getState = () => JSON.parse(readFileSync(cwd + "/.vern/state.json", "utf8"))
  async function prepare() {
    for (const name of [...platformPackages, "create-vern"]) {
      const tar = await Bun.file(cwd + "/vendor/" + name.split("/").pop() + ".tgz").arrayBuffer()
      const entries = Object.fromEntries(await new Bun.Archive(tar).files())
      const pkg = JSON.parse(await entries["package/package.json"].text())
      pkg.version = version
      for (const key of Object.keys(pkg.dependencies))
        if (key.startsWith("@vernjs/")) pkg.dependencies[key] = version
      metadata.set(name, pkg)
      blobs.set(
        name,
        await new Bun.Archive(
          { ...entries, "package/package.json": JSON.stringify(pkg) },
          { compress: "gzip" },
        ).bytes(),
      )
    }
  }
  await prepare()
  await cli(false, "upgrade")
  assert.equal(getState().version, current)
  corrupt = true
  assert.match(await cli(true, "upgrade", "--apply"), /integrity mismatch/)
  assert.equal(getState().version, current)
  assert.equal((await cli(false, "--version")).trim(), current)
  corrupt = false
  await cli(false, "upgrade", "--apply")
  assert.equal(getState().version, version)
  await cli(false, "doctor")
  assert.equal((await cli(false, "--version")).trim(), version)
  if (!onlyUpgrade) {
    // Exercise Bun's registry installer with a second patch and no workspace overrides.
    const root = await Bun.file(cwd + "/package.json").json()
    delete root.workspaces
    await Bun.write(cwd + "/package.json", JSON.stringify(root))
    version = version.replace(/\d+$/, (v) => String(Number(v) + 1))
    await prepare()
    await cli(false, "upgrade", "--apply")
    assert.equal(getState().version, version)
    await cli(false, "doctor")
    assert.equal((await cli(false, "--version")).trim(), version)
    console.log(
      "Passed third-party hook trust, plugin generator, and coordinated local registry upgrade",
    )
  }
} finally {
  server.stop(true)
}
