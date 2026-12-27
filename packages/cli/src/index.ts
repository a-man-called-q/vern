import { upgrade } from "./upgrade"
import { parseArgs } from "node:util"
import { resolve } from "node:path"
import {
  create,
  doctor,
  initial,
  inspect,
  plan,
  version,
  lookup,
  registryUrl,
  fetchPlugin,
  download,
} from "@vernjs/core"
import { preset, operation } from "@vernjs/sdk"
export async function run(args: string[]) {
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
      offline: { type: "boolean" },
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
      "vern init NAME [--preset minimal|api|internal|saas] [--postgres] [--port 3000]\nvern inspect | doctor | sync | upgrade | add ID | remove ID | link APP SERVICE | grant ROLE --permissions orders:read\nvern generate app|service|role NAME [--links a,b] [--fields title:string,count:number] [--using GENERATOR] [--scope platform] [--permissions a,b]\nvern search TERM | review PACKAGE [--to VERSION]\nvern install PACKAGE [--to VERSION] [--trust SHA512] [--registry URL]\nvern upgrade [--offline | --registry URL] [--to VERSION]\nWorkspace changes preview by default. Use --apply to write.",
    )
  if (cmd === "init") {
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
    const d = doctor(root)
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
      manifest: JSON.parse((await files.get("package/vern.json")?.text()) ?? "null"),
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
    const manifest = await fetchPlugin(registry, release, config, v.trust, previous?.version)
    const p = plan(
      root,
      ordered.some((p) => p.id === manifest.id)
        ? { op: "upgrade" }
        : { op: "add", plugin: manifest.id },
      undefined,
      { manifest, name: a, registry, integrity: release.dist.integrity },
    )
    out({ manifest, paths: p.paths, notes: p.notes, digest: p.digest })
    if (apply) p.apply()
    return
  }
  const request = operation.parse(
    cmd === "generate"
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
export function main(args: string[]) {
  run(args).catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
}
