import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  rmSync,
  mkdtempSync,
  unlinkSync,
  lstatSync,
} from "node:fs"
import { join, dirname } from "node:path"
import { frameworkRelease, download, version, json, lookup, type Release } from "@vernjs/core"

// A vendored workspace can upgrade without publishing its packages or replacing the user's application.
async function stage(dir: string, registry: string, release: Release) {
  const { files, buffer } = await download(registry, release)
  const key = release.name.split("/").pop()!
  const folder = join(dir, key)
  for (const [path, file] of files) {
    if (
      !/^package\/[a-zA-Z0-9_./-]+$/.test(path) ||
      path.split("/").some((s) => s === "." || s === "..")
    )
      throw Error("Unexpected package path")
    const destination = join(folder, path.slice("package/".length))
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, new Uint8Array(await file.arrayBuffer()), {
      flag: "wx",
      mode: path.endsWith("/bin.ts") ? 0o755 : 0o644,
    })
  }
  writeFileSync(folder + ".tgz", new Uint8Array(buffer))
  return key
}
export async function upgrade(
  registry: string,
  to: string | undefined,
  apply: boolean,
  explicit: boolean,
) {
  const current = JSON.parse(readFileSync(".vern/state.json", "utf8")).version
  const releases = await frameworkRelease(registry, current, to)
  const next = releases[0].version
  const pkg = JSON.parse(readFileSync("package.json", "utf8"))
  const vendor = pkg.workspaces?.includes("vendor/*")
  if (vendor) releases.push(await lookup(registry, "create-vern", next))
  console.log(json({ registry, from: current, to: next, packages: releases.map((r) => r.name) }))
  if (next === current) return false
  if (!apply) return true
  if (vendor && !explicit)
    throw Error("Set --registry explicitly before replacing local preview packages")
  const previous = new Map<string, Buffer | null>()
  for (const path of ["package.json", "bun.lock"]) {
    if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) throw Error("Unexpected symlink")
    previous.set(path, existsSync(path) ? readFileSync(path) : null)
  }
  const temp = mkdtempSync(".vern-upgrade-")
  const moved: string[] = []
  function run(...args: string[]) {
    const proc = Bun.spawnSync([process.execPath, ...args], { stdout: "inherit", stderr: "inherit" })
    if (proc.exitCode !== 0) throw Error("Upgrade step failed: " + args[0])
  }
  try {
    if (vendor) {
      if (lstatSync("vendor").isSymbolicLink()) throw Error("Unexpected symlink")
      const keys: string[] = []
      for (const release of releases) keys.push(await stage(temp, registry, release))
      mkdirSync(join(temp, "backup"))
      for (const key of keys) {
        const dir = "vendor/" + key
        if (!existsSync(dir) && !existsSync(dir + ".tgz")) continue
        if (lstatSync(dir).isSymbolicLink() || lstatSync(dir + ".tgz").isSymbolicLink())
          throw Error("Unexpected vendor symlink")
        const archive = new Bun.Archive(await Bun.file(dir + ".tgz").arrayBuffer())
        const originals = await archive.files()
        for (const file of new Bun.Glob("**/*").scanSync({ cwd: dir, dot: true, onlyFiles: true })) {
          if (file.startsWith("node_modules/")) continue
          const original = originals.get("package/" + file)
          if (
            !original ||
            !readFileSync(join(dir, file)).equals(Buffer.from(await original.arrayBuffer()))
          )
            throw Error("Modified vendor file " + key + "/" + file)
        }
      }
      for (const path of keys.flatMap((k) => [k, k + ".tgz"])) {
        if (existsSync("vendor/" + path)) renameSync("vendor/" + path, join(temp, "backup", path))
        moved.push(path)
        renameSync(join(temp, path), "vendor/" + path)
      }
    }
    for (const field of ["dependencies", "devDependencies"])
      for (const r of releases) {
        if (pkg[field]?.[r.name]) pkg[field][r.name] = next
      }
    writeFileSync("package.json", json(pkg))
    run("install", "--ignore-scripts", ...(vendor ? [] : ["--registry", registry]))
    const entry = "node_modules/@vernjs/cli"
    if (JSON.parse(readFileSync(entry + "/package.json", "utf8")).version !== next)
      throw Error("Installed CLI mismatch")
    // Resolve any new framework dependencies before committing managed files.
    const prep = Bun.spawnSync([process.execPath, entry + "/src/bin.ts", "upgrade-dependencies"], {
      stderr: "inherit",
    })
    if (prep.exitCode !== 0) throw Error("Upgrade preflight failed")
    const updated = JSON.parse(prep.stdout.toString())
    if (updated) {
      writeFileSync("package.json", updated)
      run("install", "--ignore-scripts", ...(vendor ? [] : ["--registry", registry]))
    }
    run(entry + "/src/bin.ts", "upgrade", "--offline", "--apply")
    return true
  } catch (err) {
    for (const path of moved.reverse()) {
      if (existsSync("vendor/" + path)) renameSync("vendor/" + path, join(temp, path))
      if (existsSync(join(temp, "backup", path)))
        renameSync(join(temp, "backup", path), "vendor/" + path)
    }
    for (const [path, before] of previous)
      if (before) writeFileSync(path, before)
      else if (existsSync(path)) unlinkSync(path)
    Bun.spawnSync([process.execPath, "install", "--frozen-lockfile", "--ignore-scripts"], {
      stderr: "inherit",
    })
    throw err
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}
