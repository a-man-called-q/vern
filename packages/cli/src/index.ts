import { upgrade } from "./upgrade"
import { parseArgs } from "node:util"
import { existsSync } from "node:fs"
import { resolve } from "node:path"
import {
  create,
  localStarter,
  registryStarter,
  doctor,
  initial,
  inspect,
  plan,
  version,
  lookup,
  registryUrl,
  fetchPluginPackage,
  download,
} from "@vernjs/core"
import { preset, operation } from "@vernjs/sdk"
export async function run(args: string[], catalog?: string) {
  const {
    values: v,
    positionals: [cmd, a, b],
  } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      registry: { type: "string" },
      to: { type: "string" },
      trust: { type: "string" },
      architecture: { type: "boolean" },
      offline: { type: "boolean" },
      template: { type: "string" },
      preset: { type: "string" },
      postgres: { type: "boolean" },
      port: { type: "string" },
      apply: { type: "boolean" },
      "dry-run": { type: "boolean" },
      scope: { type: "string" },
      links: { type: "string" },
      permissions: { type: "string" },
      fields: { type: "string" },
      using: { type: "string" },
      help: { type: "boolean" },
      version: { type: "boolean" },
    },
  })
  const out = (value: unknown) => console.log(JSON.stringify(value, null, 2))
  if (v.version) return console.log(version)
  if (!cmd || v.help)
    return console.log(
      "vern init NAME [--preset minimal|api|internal|saas | --template PATH_OR_PACKAGE] [--postgres] [--port 3000]\nvern inspect | doctor [--architecture] | sync | upgrade | add ID | remove ID | link APP SERVICE | grant ROLE --permissions orders:read\nvern generate module FILE.dim|FILE.json\nvern generate app|service|role NAME [--links a,b] [--fields title:string,count:number] [--using GENERATOR] [--scope platform] [--permissions a,b]\nvern search TERM | review PACKAGE [--to VERSION]\nvern install PACKAGE [--to VERSION] [--trust SHA512] [--registry URL]\nvern upgrade [--offline | --registry URL] [--to VERSION]\nWorkspace changes preview by default. Use --apply to write.",
    )
  if (cmd === "init") {
    if (v.template && v.preset) throw Error("Choose a preset or a template")
    const selected = v.template ?? v.preset
    const bundled =
      selected && catalog && /^[a-z][a-z0-9-]*$/.test(selected) ? resolve(catalog, selected) : undefined
    if (v.template || (bundled && existsSync(bundled))) {
      const base = initial(a, "saas", v.postgres ? "postgres" : "sqlite", Number(v.port ?? 3000))
      const project =
        bundled && existsSync(bundled)
          ? localStarter(base, bundled)
          : existsSync(selected!)
            ? localStarter(base, selected!)
            : await registryStarter(base, selected!, v)
      if (v["dry-run"])
        return out({
          config: project.config,
          files: Object.keys(project.files),
          dependencies: project.dependencies,
        })
      create(resolve(a), project.config, project)
      return console.log("Created " + a + ". See " + a + "/README.md for setup.")
    }
    const kind = preset.parse(
      v.preset ??
        (process.stdin.isTTY
          ? prompt("Preset (saas, minimal, internal, api)", "saas") || "saas"
          : "saas"),
    )
    const config = initial(a, kind, v.postgres ? "postgres" : "sqlite", Number(v.port ?? 3000))
    if (v["dry-run"]) return out(config)
    create(resolve(a), config)
    return console.log("Created " + a + ". See " + a + "/README.md for setup.")
  }
  const root = process.cwd()
  if (cmd === "inspect") return out(inspect(root))
  if (cmd === "doctor") {
    const d = doctor(root, v.architecture)
    out(d)
    if (!d.ok) process.exitCode = 1
    return
  }
  const apply = !!v.apply && !v["dry-run"]
  if (cmd === "upgrade" && !v.offline) {
    if (await upgrade(registryUrl(v.registry), v.to, apply, !!v.registry)) return
  }
  if (cmd === "search") {
    const search = new URL("-/v1/search", registryUrl(v.registry))
    search.searchParams.set("text", "keywords:vern-plugin " + (a ?? ""))
    search.searchParams.set("size", "20")
    const res = await fetch(search, { signal: AbortSignal.timeout(15000), redirect: "error" })
    if (!res.ok) throw Error("Search failed " + res.status)
    const items = (await res.json()) as {
      objects: { package: { name: string; version: string; description?: string } }[]
    }
    return out(
      items.objects.map(({ package: p }) => ({
        name: p.name,
        version: p.version,
        description: p.description,
      })),
    )
  }
  if (cmd === "review") {
    const registry = registryUrl(v.registry)
    const release = await lookup(registry, a, v.to)
    const { files } = await download(registry, release)
    return out({
      name: release.name,
      version: release.version,
      integrity: release.dist.integrity,
      starter: files.has("package/starter.json")
        ? Object.fromEntries(
            await Promise.all(
              [...files]
                .filter(
                  ([path]) => path === "package/starter.json" || path.startsWith("package/files/"),
                )
                .map(async ([path, file]) => [path, await file.text()]),
            ),
          )
        : undefined,
      manifest: JSON.parse((await files.get("package/vern.json")?.text()) ?? "null"),
      runtime: await files.get("package/runtime.mjs")?.text(),
      hook: await files.get("package/vern.mjs")?.text(),
    })
  }
  if (cmd === "upgrade-dependencies") {
    const pkg = plan(root, { op: "upgrade" }).changes.find((c) => c.file === "package.json")
    return out(pkg?.after ?? null)
  }
  if (cmd === "install") {
    const registry = registryUrl(v.registry)
    const release = await lookup(registry, a, v.to)
    const { config, ordered } = inspect(root)
    const previous = Object.values((await Bun.file(".vern/state.json").json()).sources ?? {}).find(
      (s: any) => s.name === a,
    ) as { version: string } | undefined
    const { manifest, runtimeCode } = await fetchPluginPackage(
      registry,
      release,
      config,
      v.trust,
      previous?.version,
    )
    const p = plan(
      root,
      ordered.some((p) => p.id === manifest.id)
        ? { op: "upgrade" }
        : { op: "add", plugin: manifest.id },
      undefined,
      { manifest, runtimeCode, name: a, registry, integrity: release.dist.integrity },
    )
    out({ manifest, paths: p.paths, notes: p.notes, digest: p.digest })
    if (apply) p.apply()
    return
  }
  const request = operation.parse(
    cmd === "generate" && a === "module"
      ? { op: "import-dim", model: await loadDim(b) }
      : cmd === "generate"
        ? {
            op: cmd,
            kind: a,
            name: b,
            links: v.links?.split(","),
            permissions: v.permissions?.split(","),
            scope: v.scope,
            using: v.using,
            fields: v.fields
              ? Object.fromEntries(v.fields.split(",").map((x) => x.split(":")))
              : undefined,
          }
        : cmd === "link"
          ? { op: cmd, app: a, service: b }
          : cmd === "grant"
            ? { op: cmd, role: a, permissions: v.permissions?.split(",") }
            : ["add", "remove"].includes(cmd)
              ? { op: cmd, plugin: a }
              : { op: cmd },
  )
  const p = plan(root, request)
  for (const change of p.changes) {
    console.log(change.file)
    const before = change.before?.split("\n") ?? [],
      after = change.after?.split("\n") ?? []
    for (const line of before) if (!after.includes(line)) console.log("- " + line)
    for (const line of after) if (!before.includes(line)) console.log("+ " + line)
  }
  out({ notes: p.notes, paths: p.paths, digest: p.digest })
  if (v.apply && !v["dry-run"]) {
    p.apply()
    console.log("Applied. Run bun install if dependencies changed.")
  }
}
export function main(args: string[], catalog?: string) {
  return run(args, catalog).catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
}

async function loadDim(file: string) {
  if (file?.endsWith(".json")) return Bun.file(file).json()
  if (!file?.endsWith(".dim")) throw Error("Expected FILE.dim or compiled FILE.json")
  const dim = Bun.which("dim")
  if (!dim) throw Error("Install Dim CLI on PATH or supply compiled JSON from dim parse")
  const result = Bun.spawnSync([dim, "parse", resolve(file)])
  if (result.exitCode !== 0) throw Error(result.stderr.toString() || "Dim compilation failed")
  return JSON.parse(result.stdout.toString())
}
