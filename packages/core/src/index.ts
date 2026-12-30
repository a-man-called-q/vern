export * from "./starter"
import type { StarterFiles } from "./starter"
import { platformPackages } from "./registry"
import { architecture } from "./architecture"
import { importDim } from "./dim"
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  lstatSync,
  unlinkSync,
  readdirSync,
} from "node:fs"
import { dirname, resolve } from "node:path"
import { initial, official } from "@vernjs/plugin-stack"
import {
  schema,
  operation,
  id,
  plugin,
  permissionsFor,
  resolvePlugins,
  dependents,
  type Config,
  type Operation,
  type Plugin,
} from "@vernjs/sdk"
import meta from "../package.json"
import { files } from "./templates"
export { initial }
export * from "./registry"
export const version = meta.version
export const json = (v: unknown) => JSON.stringify(v, null, 2) + "\n"
function assert(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg)
}
function safe(root: string, file: string) {
  let path = root
  for (const part of file.split("/")) {
    assert(/^[.a-zA-Z0-9_-]+$/.test(part) && part !== "." && part !== "..", "Unsafe path")
    path = resolve(path, part)
    assert(!lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink(), "Symlink " + file)
  }
  return path
}
function read(root: string, file: string) {
  const path = safe(root, file)
  return existsSync(path) ? readFileSync(path, "utf8") : null
}
export function inspect(root: string, source?: Config, staged?: Plugin) {
  const config = schema.parse(source ?? JSON.parse(read(root, "vern.json") ?? "null"))
  const view = structuredClone(config)
  for (const key of config.application?.screens ?? [])
    assert(Object.hasOwn(config.applications, key), "Unknown custom screen " + key)
  const env = new Set<string>()
  delete view.modules
  delete view.subscriptions
  delete view.metrics
  const waiting = config.plugins.map((key) => {
    const p =
      official.find((p) => p.id === key) ??
      (staged?.id === key
        ? staged
        : plugin.parse(JSON.parse(read(root, "plugins/" + key + ".json") ?? "null")))
    assert(p.id === key, "Plugin id mismatch")
    return p
  })
  const { ordered, dependencies, providers } = resolvePlugins(waiting)
  const scoped = new Set(ordered.filter((p) => p.tenant).map((p) => p.id))
  for (const p of ordered) {
    const requires = dependencies.get(p.id)!.filter((key) => scoped.has(key))
    if (requires.length && !p.tenant) throw Error(p.id + " must declare tenant policy for " + requires)
    if (p.tenant) {
      assert(
        ![...Object.values(p.apps), ...Object.values(p.roles)].some((r) => r.scope === "platform"),
        "Tenant plugin cannot grant platform access",
      )
      ;(view.modules ??= []).push({
        id: p.id,
        description: p.description,
        requires,
        ...p.tenant,
        services: Object.keys(p.services),
        apps: Object.keys(p.apps),
        roles: Object.keys(p.roles),
      })
    }
    assert(p.id !== "records" || !p.runtime, "Reserved event namespace records")
    for (const event of new Set(p.runtime?.subscriptions)) {
      assert(
        event.startsWith(p.id + ".") || p.runtime?.access?.events.includes(event),
        "Declare access to " + event,
      )
      ;(view.subscriptions ??= []).push({ plugin: p.id, event })
    }
    for (const key of p.env) {
      assert(
        !["BETTER_AUTH_SECRET", "APP_URL", "DATABASE_URL", "POSTGRES_PASSWORD", "SQLITE_PATH"].includes(
          key,
        ) &&
          !key.startsWith("VERN_") &&
          !env.has(key),
        "Conflicting env " + key,
      )
      env.add(key)
    }
    for (const [target, extra] of [
      [view.services, p.services],
      [view.roles, p.roles],
      [view.applications, p.apps],
    ] as const) {
      for (const key of Object.keys(extra)) assert(!Object.hasOwn(target, key), "Duplicate " + key)
      Object.assign(target, extra)
    }
  }
  for (const key of [
    "hono",
    "better-auth",
    "drizzle",
    config.database,
    ...(Object.keys(view.applications).length ? ["tanstack"] : []),
  ])
    assert(config.plugins.includes(key), "Missing " + key)
  for (const [name, app] of Object.entries(view.applications)) {
    assert(!Object.hasOwn(view.services, name), "Duplicate " + name)
    for (const link of app.links)
      assert(
        app.scope === "organization" && Object.hasOwn(view.services, link),
        "Invalid service link " + link,
      )
  }
  for (const [key, s] of Object.entries(view.services))
    assert(Object.keys(s.fields).length && s.database, "Expected persistent fields for " + key)
  for (const p of ordered)
    for (const metric of p.metrics ?? []) {
      assert(!view.metrics?.some((m) => m.id === metric.id), "Duplicate metric " + metric.id)
      const service = view.services[metric.service]
      assert(
        service &&
          metric.label.en &&
          (metric.aggregate === "count"
            ? !metric.field
            : metric.field && service.fields[metric.field] === "number"),
        "Invalid metric " + metric.id,
      )
      ;(view.metrics ??= []).push({ ...metric, plugin: p.id })
    }
  const permissions = permissionsFor(view)
  for (const p of ordered)
    for (const action of p.runtime?.actions ?? []) permissions.push(p.id + ":run-" + action)
  for (const [key, r] of Object.entries(view.roles))
    for (const perm of r.permissions) {
      const scope =
        perm === "organizations:manage"
          ? "platform"
          : perm.endsWith(":open")
            ? view.applications[perm.split(":")[0]]?.scope
            : "organization"
      assert(permissions.includes(perm) && scope === r.scope, "Invalid permission " + key + " " + perm)
    }
  return { config, view, ordered, env: [...env], providers: Object.fromEntries(providers) }
}
function edit(root: string, action: Operation) {
  const { config: c, view, ordered } = inspect(root)
  switch (action.op) {
    case "import-dim":
      importDim(c, view, action.model)
      break
    case "add":
      c.plugins.push(action.plugin)
      break
    case "remove":
      assert(c.plugins.includes(action.plugin), "Missing plugin")
      const blocked = dependents(resolvePlugins(ordered).dependencies, action.plugin)
      assert(!blocked.length, "Required by " + blocked.join(", "))
      c.plugins = c.plugins.filter((p) => p !== action.plugin)
      break
    case "grant":
      assert(c.roles[action.role], "Unknown role")
      c.roles[action.role].permissions = [
        ...new Set([...c.roles[action.role].permissions, ...action.permissions]),
      ]
      break
    case "link":
      assert(c.applications[action.app], "Unknown app")
      if (!c.applications[action.app].links.includes(action.service))
        c.applications[action.app].links.push(action.service)
      break
    case "generate": {
      const name = id.parse(action.name)
      const scope = action.scope ?? "organization"
      if (action.kind === "role") {
        assert(!Object.hasOwn(view.roles, name), "Duplicate role")
        c.roles[name] = { scope, permissions: action.permissions ?? [] }
        break
      }
      assert(
        !Object.hasOwn(view.applications, name) && !Object.hasOwn(view.services, name),
        "Duplicate project",
      )
      if (action.kind === "app") {
        if (!c.plugins.includes("tanstack")) c.plugins.push("tanstack")
        c.applications[name] = { scope, links: action.links ?? [] }
      } else {
        const generators = ordered
          .flatMap((p) => Object.entries(p.generators))
          .filter(([k]) => k === action.using)
        if (action.using) assert(generators.length === 1, "Unknown or ambiguous generator")
        c.services[name] = generators[0]?.[1] ?? {
          fields: action.fields ?? { title: "string" },
          database: true,
        }
      }
    }
  }
  return c
}
export type Acquisition = {
  runtimeCode?: string
  manifest: Plugin
  name: string
  integrity: string
  registry: string
}
export function plan(
  root: string,
  request: Operation = { op: "sync" },
  seed?: Config,
  acquired?: Acquisition,
  starter?: StarterFiles,
) {
  const action = operation.parse(request)
  assert(!starter || seed, "Starter files are only allowed during creation")
  const previous = read(root, ".vern/state.json")
  const state = JSON.parse(previous ?? '{"owned":{},"plugins":{}}')
  assert(seed ? !previous : !!previous, "Workspace state mismatch")
  const { config, view, ordered, env } = inspect(root, seed ?? edit(root, action), acquired?.manifest)
  const hashes: Record<string, string> = {}
  const changes: { file: string; before: string | null; after: string | null }[] = []
  const hash = (s: string) => new Bun.CryptoHasher("sha256").update(s).digest("hex")
  const seeded = new Set<string>()
  const put = (file: string, after: string | null, managed = false) => {
    if (starter && Object.hasOwn(starter.files, file)) {
      assert(!managed, "Starter conflicts with managed file " + file)
      after = starter.files[file]
      seeded.add(file)
    }
    const before = read(root, file)
    if (managed) {
      if (before !== null) assert(state.owned[file] === hash(before), "Managed file changed: " + file)
      if (after !== null) hashes[file] = hash(after)
    }
    if (before !== after) changes.push({ file, before, after })
  }
  const sources = { ...state.sources }
  if (acquired) {
    const { manifest, runtimeCode, ...origin } = acquired
    const key = manifest.id
    assert(!official.some((p) => p.id === key), "Official plugin ID")
    const file = "plugins/" + key + ".json"
    const old = sources[key]
    if (old) {
      assert(old.name === origin.name && old.registry === origin.registry, "Package conflict")
      assert(!read(root, file) || hash(read(root, file)!) === old.hash, "Local plugin edited")
      assert(Bun.semver.order(manifest.version, old.version) > 0, "Already installed or downgrade")
    } else assert(read(root, file) === null, "Local manifest already exists")
    if (manifest.runtime) {
      assert(runtimeCode?.trim(), "Expected runtime.mjs")
      const entry = "src/plugins/" + key + ".mjs"
      const current = read(root, entry)
      assert(current === null || old?.runtimeHash === hash(current), "Local runtime edited")
      put(entry, runtimeCode!)
    }
    put(file, json(manifest))
    sources[key] = {
      ...origin,
      runtimeHash: runtimeCode ? hash(runtimeCode) : undefined,
      version: manifest.version,
      hash: hash(json(manifest)),
    }
  }
  const notes: string[] = []
  const versions = Object.fromEntries(ordered.map((p) => [p.id, p.version]))
  const upgrade = action.op === "upgrade"
  if (!seed) {
    assert(upgrade || state.version === version, "Run upgrade first")
    assert(Bun.semver.order(state.version, version) <= 0, "Refusing downgrade")
    for (const p of ordered) {
      const old = state.plugins[p.id]
      if (!old || old === p.version) continue
      assert(upgrade && Bun.semver.order(old, p.version) < 0, "Plugin version mismatch, check upgrade")
      for (const m of p.migrations)
        if (Bun.semver.order(old, m.version) < 0 && Bun.semver.order(m.version, p.version) <= 0)
          notes.push(p.id + " " + m.notice)
    }
  }
  const runtimeSources: string[] = []
  const runtimes = ordered
    .filter((p) => p.runtime)
    .map((p) => {
      const bundled = !!sources[p.id]?.runtimeHash
      const entry = "src/plugins/" + p.id + (bundled ? ".mjs" : ".ts")
      const code = acquired?.manifest.id === p.id ? acquired.runtimeCode : read(root, entry)
      assert(code?.trim(), "Missing runtime " + entry)
      if (bundled) assert(hash(code!) === sources[p.id].runtimeHash, "Local runtime edited")
      runtimeSources.push(hash(code!))
      const access = p.runtime!.access
      for (const key of access?.network ?? [])
        assert(p.env.includes(key), "Undeclared network URL " + key)
      return { id: p.id, actions: p.runtime!.actions, env: p.env, entry, access }
    })
  const output = files(view, env, version, runtimes)
  if (runtimes.length && (action.op === "add" || acquired))
    notes.push("Review trusted gateway code: " + runtimes.map((r) => r.entry).join(", "))
  // Extension points are created once. Removing a plugin leaves user modules on disk.
  if (view.application?.worker && read(root, "src/events.ts") === null)
    put(
      "src/events.ts",
      `import type { BusinessEvent } from "@vernjs/runtime"
// Events can be retried. Deduplicate downstream work by tenant and event ID.
export default function handle(_event: BusinessEvent) {}
`,
    )
  const serverImports: string[] = [],
    browserImports: string[] = []
  for (const [index, key] of Object.keys(view.services).entries()) {
    const file = "services/" + key + "/index.ts"
    if (read(root, file) === null)
      put(
        file,
        "export default function validate(data: Readonly<Record<string,unknown>>) {\n  // Throw to reject a write after field validation.\n  return data\n}\n",
      )
    serverImports.push("import validate" + index + " from '../services/" + key + "/index'")
  }
  for (const [index, key] of Object.keys(view.applications).entries()) {
    const file = "apps/" + key + "/index.tsx"
    const legacyHome =
      'export default function Home({tenant}:{tenant:string}) {\n  return <p>{tenant || "Platform"} · ' +
      key +
      "</p>\n}\n"
    const home = read(root, file)
    const custom = view.application?.screens.includes(key)
    if ((seed || !custom) && (home === null || (action.op === "upgrade" && home === legacyHome)))
      put(file, "export default function Home(_props: {tenant:string}) { return null }\n")
    browserImports.push("import App" + index + " from '../apps/" + key + "/index'")
  }
  output.managed[".vern/validators.ts"] =
    serverImports.join("\n") +
    "\nexport default {" +
    Object.keys(view.services)
      .map((key, i) => JSON.stringify(key) + ":validate" + i)
      .join(",") +
    "}\n"
  output.managed[".vern/screens.ts"] =
    browserImports.join("\n") +
    "\nexport default {" +
    Object.keys(view.applications)
      .map((key, i) => JSON.stringify(key) + ":App" + i)
      .join(",") +
    "}\n"

  if (seed || upgrade) {
    const pkg = seed ? output.pkg : JSON.parse(read(root, "package.json")!)
    pkg.devDependencies["@tailwindcss/vite"] ??= output.pkg.devDependencies["@tailwindcss/vite"]
    for (const field of ["dependencies", "devDependencies"] as const)
      for (const key of Object.keys(output.pkg[field]))
        if (key.startsWith("@vernjs/")) pkg[field][key] = version
    if (upgrade && !state.owned[".vern/processes.json"]) {
      for (const field of ["dependencies", "devDependencies"] as const)
        for (const [key, value] of Object.entries(output.pkg[field])) pkg[field][key] ??= value
      const legacy = {
        dev: "bun run build && bun --watch src/server.ts",
        start: "bun src/server.ts",
        build: "bun build src/main.tsx --target browser --outfile dist/main.js --minify",
      }
      for (const key of Object.keys(legacy) as (keyof typeof legacy)[]) {
        if (pkg.scripts[key] === legacy[key]) pkg.scripts[key] = output.pkg.scripts[key]
        else if (pkg.scripts[key] !== output.pkg.scripts[key]) notes.push("Review custom script " + key)
      }
      const ignore = output.once[".gitignore"]
      if (read(root, ".gitignore") === ignore.replace("**/routeTree.gen.ts\n.tanstack/\n", ""))
        put(".gitignore", ignore)
      const ts = JSON.parse(output.once["tsconfig.json"])
      ts.include = ["src", "vern.config.ts"]
      if (read(root, "tsconfig.json") === JSON.stringify(ts, null, 2))
        put("tsconfig.json", output.once["tsconfig.json"])
      const moon = ".moon/workspace.yml"
      if (
        read(root, moon) === 'projects:\n  sources:\n    workspace: "."\nvcs:\n  defaultBranch: main\n'
      )
        put(moon, output.once[moon])
      const docker = read(root, "Dockerfile")
      if (docker === output.once.Dockerfile.replace('".vern/run.ts","all"', '"src/server.ts"'))
        put("Dockerfile", output.once.Dockerfile)
      notes.push("Review custom src/server.ts routes before switching to the new gateway.")
    }
    for (const [name, value] of Object.entries(starter?.dependencies ?? {})) {
      assert(
        !Object.hasOwn(pkg.dependencies, name) && !Object.hasOwn(pkg.devDependencies, name),
        "Reserved dependency " + name,
      )
      pkg.dependencies[name] = value === "framework" ? version : value
    }
    if (upgrade)
      for (const name of Object.keys(pkg.dependencies))
        if (platformPackages.includes(name)) pkg.dependencies[name] = version
    put("package.json", json(pkg))
  }
  if (upgrade && Bun.semver.order(state.version, "1.1.1") < 0) {
    const skill = ".agents/skills/ui-design/SKILL.md"
    const guide = output.once["AGENTS.md"]
    if (read(root, "AGENTS.md") === guide.split("\n\n")[0] + "\n" && read(root, skill) === null) {
      put(skill, output.once[skill])
      put("AGENTS.md", guide)
    }
  }
  if (seed) for (const [file, text] of Object.entries(output.once)) put(file, text)
  for (const [file, text] of Object.entries(output.managed)) put(file, text, true)
  for (const file of Object.keys(state.owned)) {
    if (
      !Object.hasOwn(hashes, file) &&
      (/^(apps|services)\/[a-z0-9-]+\//.test(file) || file === "compose.yaml")
    )
      put(file, null, true)
  }
  if (starter)
    for (const file of Object.keys(starter.files)) if (!seeded.has(file)) put(file, starter.files[file])
  put("vern.json", json(config))
  put(".vern/state.json", json({ version, plugins: versions, owned: hashes, sources }))
  const digest = hash(json({ action, changes, notes, ordered, config, runtimeSources }))
  function apply() {
    if (!seed) assert(plan(root, action, undefined, acquired).digest === digest, "Stale plan")
    const done: typeof changes = []
    try {
      for (const item of changes) {
        assert(read(root, item.file) === item.before, "Stale plan")
        const path = safe(root, item.file)
        mkdirSync(dirname(path), { recursive: true })
        if (item.after === null) unlinkSync(path)
        else writeFileSync(path, item.after, { flag: item.before === null ? "wx" : "w" })
        done.push(item)
      }
    } catch (err) {
      for (const d of done.reverse())
        if (d.before === null) unlinkSync(safe(root, d.file))
        else writeFileSync(safe(root, d.file), d.before)
      throw err
    }
  }
  return { digest, notes, paths: changes.map((x) => x.file), changes, apply }
}
export function create(root: string, config: Config, starter?: StarterFiles) {
  mkdirSync(root, { recursive: true })
  assert(readdirSync(root).length === 0, "Destination must be empty")
  plan(root, { op: "sync" }, config, undefined, starter).apply()
}
export function doctor(root: string, checkArchitecture = false) {
  const { view, env } = inspect(root)
  const missing = [
    ...(view.application
      ? ["src/application.ts", ...view.application.screens.map((key) => "apps/" + key + "/index.tsx")]
      : []),
    ...(view.application?.worker ? ["src/events.ts"] : []),
    "package.json",
    "src/server.ts",
    ".vern/run.ts",
    "vern.config.ts",
  ].filter((p) => !read(root, p))
  const pkg = JSON.parse(read(root, "package.json") ?? "{}")
  const violations = checkArchitecture ? architecture(root, view) : []
  const drift = plan(root).paths
  for (const field of ["dependencies", "devDependencies"] as const) {
    const deps = files(view, env, version).pkg[field]
    for (const [key, value] of Object.entries(deps))
      if (key.startsWith("@vernjs/") && pkg[field]?.[key] !== value) drift.push("package.json " + key)
  }
  return {
    ok: !missing.length && !drift.length && !violations.length,
    violations,
    missing,
    drift,
    requiredEnv: env,
    apps: Object.keys(view.applications),
    services: Object.keys(view.services),
  }
}
