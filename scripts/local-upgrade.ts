import { resolve, join } from "node:path"
import { mkdtempSync, rmSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { version } from "../packages/core/src"
const destination = process.argv[2]
if (!destination) throw Error("Pass a local project directory")
const cwd = resolve(destination)
if (!JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")).workspaces?.includes("vendor/*"))
  throw Error("Expected vendored project")
const dir = mkdtempSync(join(tmpdir(), "vern-pack-"))
const packages = new Map<string, Uint8Array>()
try {
  for (const file of new Bun.Glob("{packages,plugins}/*/package.json").scanSync(".")) {
    const root = resolve(file, "..")
    const pkg = JSON.parse(readFileSync(file, "utf8"))
    if (pkg.version !== version) throw Error("Inconsistent package versions")
    const tar = join(dir, pkg.name.split("/").pop() + ".tgz")
    const r = Bun.spawnSync(
      [process.execPath, "pm", "pack", "--ignore-scripts", "--filename", tar, "--quiet"],
      { cwd: root },
    )
    if (r.exitCode !== 0) throw Error("Packing failed")
    packages.set(pkg.name, readFileSync(tar))
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
const registry = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(req) {
    const path = decodeURIComponent(new URL(req.url).pathname.slice(1))
    const name = path.replace(/^tgz\//, "")
    const bytes = packages.get(name)
    if (!bytes) return new Response(null, { status: 404 })
    if (path.startsWith("tgz/")) return new Response(new Uint8Array(bytes))
    return Response.json({
      "dist-tags": { latest: version },
      versions: {
        [version]: {
          name,
          version,
          dist: {
            tarball: "/tgz/" + name,
            integrity: "sha512-" + new Bun.CryptoHasher("sha512").update(bytes).digest("base64"),
          },
        },
      },
    })
  },
})
try {
  const cmd = [
    process.execPath,
    resolve("packages/cli/src/bin.ts"),
    "upgrade",
    "--registry",
    registry.url.href,
  ]
  if (process.argv.includes("--apply")) cmd.push("--apply")
  const child = Bun.spawn(cmd, { cwd, stdout: "inherit", stderr: "inherit" })
  process.exitCode = await child.exited
} finally {
  registry.stop(true)
}
