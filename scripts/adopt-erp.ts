import { resolve, dirname } from "node:path"
import { lstatSync, readFileSync, writeFileSync, mkdirSync, unlinkSync } from "node:fs"
import { initial, localStarter, json } from "../packages/core/src"
import { files } from "../packages/core/src/templates"
import { version } from "../packages/core/src"

if (!process.argv[2]) throw Error("Pass the path of a vendored ERP project")
const root = resolve(process.argv[2])
function path(file: string) {
  let current = root
  for (const part of file.split("/")) {
    current = resolve(current, part)
    if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink())
      throw Error("Unexpected symlink " + file)
  }
  return current
}
const read = (file: string) => readFileSync(path(file), "utf8")
const config = JSON.parse(read("vern.json"))
const pkg = JSON.parse(read("package.json"))
const state = JSON.parse(read(".vern/state.json"))
if (
  !config.plugins.includes("erp") ||
  config.application ||
  !state.plugins.erp ||
  !pkg.workspaces?.includes("vendor/*")
)
  throw Error("Expected a legacy vendored ERP project")
const kit = localStarter(
  initial(config.name, "saas", config.database, config.port),
  resolve(import.meta.dir, "../packages/create-vern/starters/erp"),
)
const server = files(kit.config, [], version).once["src/server.ts"]
const previous = server
  .replace("platform,loadApplication", "platform")
  .replace(",await loadApplication(config)", "")
if (read("src/server.ts") !== previous)
  throw Error("Custom src/server.ts detected. Merge the application loader first.")
config.plugins = config.plugins.filter((id: string) => id !== "erp")
config.application = kit.config.application
for (const [name, value] of Object.entries(kit.dependencies)) {
  if (pkg.dependencies[name] && pkg.dependencies[name] !== value && name !== "@vernjs/access")
    throw Error("Review existing dependency " + name)
  pkg.dependencies[name] = value === "framework" ? state.version : value
}
const changes: Record<string, string> = {
  "vern.json": json(config),
  "package.json": json(pkg),
  "src/server.ts": server,
}
for (const [file, source] of Object.entries(kit.files)) {
  if (file === "README.md") continue
  if (
    lstatSync(path(file), { throwIfNoEntry: false }) &&
    !(
      file.startsWith("apps/") &&
      read(file) === "export default function Home(_props: {tenant:string}) { return null }\n"
    )
  )
    throw Error("Refusing to replace " + file)
  changes[file] = source
}
console.log(json({ root, from: state.version, to: version, paths: Object.keys(changes) }))
if (process.argv.includes("--apply")) {
  const backups = new Map<string, string | null>()
  try {
    for (const [file, source] of Object.entries(changes)) {
      const out = path(file)
      const old = lstatSync(out, { throwIfNoEntry: false }) ? read(file) : null
      mkdirSync(dirname(out), { recursive: true })
      backups.set(file, old)
      writeFileSync(out, source, { flag: old === null ? "wx" : "w" })
    }
    const proc = Bun.spawnSync(
      [process.execPath, resolve(import.meta.dir, "local-upgrade.ts"), root, "--apply"],
      { stdout: "inherit", stderr: "inherit" },
    )
    if (proc.exitCode !== 0) throw Error("Upgrade failed")
  } catch (e) {
    for (const [file, before] of backups)
      if (before === null) {
        if (lstatSync(path(file), { throwIfNoEntry: false })) unlinkSync(path(file))
      } else writeFileSync(path(file), before)
    throw e
  }
}
