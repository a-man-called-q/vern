import { mkdirSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs"
import { resolve } from "node:path"
import { tmpdir } from "node:os"
import { id } from "../packages/sdk/src"
import { json } from "../packages/core/src"
const target = process.argv[2] || mkdtempSync(resolve(tmpdir(), "vern-")) + "/sample"
const cwd = resolve(target)
const name = cwd.split("/").pop()!
id.parse(name)
mkdirSync(resolve(cwd, ".."), { recursive: true })
run(
  resolve(cwd, ".."),
  process.execPath,
  resolve("packages/create-vern/src/bin.ts"),
  name,
  "--preset",
  process.argv[3] || "saas",
  ...(!process.argv[2] ? ["--port", process.env.VERN_TEST_PORT || "3000"] : []),
)
function run(dir: string, ...cmd: string[]) {
  const r = Bun.spawnSync(cmd, { cwd: dir, stdout: "inherit", stderr: "inherit" })
  if (r.exitCode) throw Error(cmd.join(" ") + " failed")
}
for (const file of new Bun.Glob("{packages,plugins}/*/package.json").scanSync(".")) {
  const root = resolve(file, "..")
  const key = JSON.parse(readFileSync(file, "utf8")).name.split("/").pop()
  const dest = resolve(cwd, "vendor", key)
  mkdirSync(dest, { recursive: true })
  const tar = resolve(cwd, "vendor", key + ".tgz")
  run(root, "bun", "pm", "pack", "--ignore-scripts", "--filename", tar, "--quiet")
  run(dest, "tar", "-xzf", tar, "--strip-components=1")
}
const pkg = JSON.parse(readFileSync(cwd + "/package.json", "utf8"))
pkg.workspaces = ["vendor/*"]
writeFileSync(cwd + "/package.json", json(pkg))
run(cwd, "bun", "install", "--ignore-scripts")
for (const cmd of ["setup", "check", "test", "build"]) run(cwd, "bun", "run", cmd)
run(cwd, "bun", "run", "vern", "doctor")

run(cwd, "bun", "install", "--frozen-lockfile", "--ignore-scripts")
if (!process.argv[2]) {
  run(cwd, "bun", "vendor/create-vern/src/bin.ts", "sample", "--preset", "internal", "--dry-run")
  mkdirSync(cwd + "/plugins", { recursive: true })
  writeFileSync(cwd + "/plugins/catalog.json", readFileSync("examples/catalog.json"))
  run(cwd, "bun", "run", "vern", "add", "catalog", "--apply")
  run(cwd, "bun", "run", "check")
  run(cwd, "bun", "run", "build")
  run(cwd, "bun", "run", "vern", "remove", "catalog", "--apply")
  run(cwd, "bun", "run", "vern", "doctor")
  run(process.cwd(), process.execPath, "scripts/smoke.ts", cwd)
  if (process.env.VERN_BROWSER_TEST) run(process.cwd(), "node", "scripts/browser.ts", cwd)
  run(process.cwd(), process.execPath, "scripts/registry-test.ts", cwd)
}
console.log("Ready at " + cwd)
