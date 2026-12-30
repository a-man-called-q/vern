import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { plugin, type Config } from "@vernjs/sdk"

export const platformPackages = [
  "access",
  "cli",
  "core",
  "mcp",
  "plugin-stack",
  "react",
  "runtime",
  "sdk",
  "ui",
  "database",
  "workflow",
].map((k) => "@vernjs/" + k)
export function registryUrl(value = process.env.VERN_REGISTRY || "https://registry.npmjs.org/") {
  const url = new URL(value)
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
    )
  )
    throw Error("Use HTTPS or a loopback registry")
  return url.href.replace(/\/?$/, "/")
}
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
export type Release = {
  name: string
  version: string
  dist: { tarball: string; integrity: string }
  deprecated?: string
}
export async function lookup(registry: string, name: string, wanted?: string) {
  if (!/^(?:@[a-z0-9-]+\/)?[a-z0-9][a-z0-9.-]*$/.test(name)) throw Error("Invalid package name")
  const res = await fetch(registryUrl(registry) + name.replace("/", "%2f"), {
    signal: AbortSignal.timeout(15000),
    redirect: "error",
  })
  if (!res.ok) throw Error(name + " registry returned " + res.status)
  const data = (await res.json()) as {
    "dist-tags": { latest: string }
    versions: Record<string, Release>
  }
  const v = wanted ?? data["dist-tags"]?.latest
  const selected = data.versions?.[v]
  if (
    !stable.test(v) ||
    !selected ||
    selected.deprecated ||
    selected.name !== name ||
    selected.version !== v ||
    !selected.dist?.integrity?.startsWith("sha512-")
  )
    throw Error("Missing stable release " + name + "@" + v)
  return selected
}
export async function frameworkRelease(registry: string, current: string, wanted?: string) {
  const cli = await lookup(registry, "@vernjs/cli", wanted)
  if (
    Bun.semver.order(cli.version, current) < 0 ||
    (!wanted && current.split(".")[0] !== cli.version.split(".")[0])
  )
    throw Error("Refusing downgrade or implicit major upgrade. Use --to to select a newer major.")
  return Promise.all(
    platformPackages.map((name) => (name === cli.name ? cli : lookup(registry, name, cli.version))),
  )
}
export async function download(registry: string, release: Release) {
  const url = new URL(release.dist.tarball, registry)
  if (url.origin !== new URL(registry).origin) throw Error("Cross-origin tarball rejected")
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw Error("Tarball unavailable")
  const buffer = await res.arrayBuffer()
  if (
    buffer.byteLength > 16_777_216 ||
    "sha512-" + new Bun.CryptoHasher("sha512").update(buffer).digest("base64") !==
      release.dist.integrity
  )
    throw Error("Package integrity mismatch")
  const files = await new Bun.Archive(buffer).files()
  const pkg = JSON.parse((await files.get("package/package.json")?.text()) ?? "{}")
  if (pkg.name !== release.name || pkg.version !== release.version)
    throw Error("Package identity mismatch")
  return { buffer, files }
}
// Only run a bundled module when the user explicitly trusts these exact bytes.
// This subprocess isolates state, not OS permissions. Discovery never imports it.
async function execute(code: string, context: unknown) {
  const tmp = mkdtempSync(join(tmpdir(), "vern-hook-"))
  try {
    writeFileSync(join(tmp, "plugin.mjs"), code)
    writeFileSync(join(tmp, "input.json"), JSON.stringify(context))
    const result = Bun.spawnSync(
      [
        process.execPath,
        "--no-install",
        "-e",
        `import run from './plugin.mjs';await Bun.write('output.json',JSON.stringify(await run(await Bun.file('input.json').json())))`,
      ],
      { cwd: tmp, env: {}, timeout: 10000, stderr: "pipe" },
    )
    if (result.exitCode !== 0)
      throw Error("Plugin hook failed: " + result.stderr.toString().slice(0, 500))
    return await Bun.file(join(tmp, "output.json")).json()
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}
export async function fetchPluginPackage(
  registry: string,
  release: Release,
  config: Config,
  trust?: string,
  previous?: string,
) {
  const { files } = await download(registry, release)
  const manifest = plugin.parse(JSON.parse((await files.get("package/vern.json")?.text()) ?? "null"))
  if (manifest.version !== release.version) throw Error("Plugin version mismatch")
  const hook = files.get("package/vern.mjs")
  if (!hook && !manifest.runtime) return { manifest, runtimeCode: undefined }
  if (trust !== release.dist.integrity)
    throw Error(
      "Executable plugin. Review package/vern.mjs and runtime.mjs before granting local code execution with --trust " +
        release.dist.integrity,
    )
  const result = !hook
    ? manifest
    : plugin.parse(
        await execute(await hook.text(), {
          event: previous ? "upgrade" : "install",
          previous,
          manifest,
          workspace: config,
        }),
      )
  if (result.id !== manifest.id || result.version !== manifest.version)
    throw Error("Hook changed plugin identity")
  const runtimeCode = result.runtime ? await files.get("package/runtime.mjs")?.text() : undefined
  if (result.runtime && !runtimeCode?.trim()) throw Error("Missing runtime.mjs")
  return { manifest: result, runtimeCode }
}
export async function fetchPlugin(...args: Parameters<typeof fetchPluginPackage>) {
  return (await fetchPluginPackage(...args)).manifest
}
