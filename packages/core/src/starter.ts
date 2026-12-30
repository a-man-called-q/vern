import { readFileSync, lstatSync } from "node:fs"
import { join, resolve } from "node:path"
import { starter, schema, type Config } from "@vernjs/sdk"
import { download, lookup, registryUrl, platformPackages } from "./registry"

export type StarterFiles = { files: Record<string, string>; dependencies: Record<string, string> }
export type StarterProject = StarterFiles & { config: Config }
export function materialize(base: Config, read: (path: string) => string): StarterProject {
  const spec = starter.parse(JSON.parse(read("starter.json")))
  const files: Record<string, string> = {}
  for (const file of spec.files) {
    if (Object.hasOwn(files, file) || file === "src/server.ts" || file === "src/config.test.ts")
      throw Error("Reserved or duplicate starter file: " + file)
    files[file] = read("files/" + file)
  }
  if (spec.application && !files["src/application.ts"]) throw Error("Missing src/application.ts")
  for (const app of spec.application?.screens ?? []) {
    if (!spec.applications[app] || !files["apps/" + app + "/index.tsx"])
      throw Error("Missing custom screen " + app)
  }
  for (const [name, v] of Object.entries(spec.dependencies)) {
    if (
      Object.hasOwn(Object.prototype, name) ||
      (name.startsWith("@vernjs/") && !platformPackages.includes(name)) ||
      platformPackages.includes(name) !== (v === "framework")
    )
      throw Error("Invalid dependency " + name)
  }
  const config = schema.parse({
    ...base,
    applications: spec.applications,
    roles: spec.roles,
    services: spec.services,
    application: spec.application,
    presentation: spec.presentation,
  })
  return { config, files, dependencies: spec.dependencies }
}
export function localStarter(base: Config, dir: string) {
  return materialize(base, (path) => {
    let file = resolve(dir)
    for (const part of path.split("/")) {
      file = join(file, part)
      if (lstatSync(file).isSymbolicLink()) throw Error("Unexpected starter symlink")
    }
    if (!lstatSync(file).isFile()) throw Error("Expected regular file")
    return readFileSync(file, "utf8")
  })
}
export async function registryStarter(
  base: Config,
  name: string,
  options: { registry?: string; to?: string; trust?: string },
) {
  const registry = registryUrl(options.registry)
  const release = await lookup(registry, name, options.to)
  const { files } = await download(registry, release)
  if (options.trust !== release.dist.integrity)
    throw Error(
      "Review the starter source before accepting " +
        name +
        "@" +
        release.version +
        " with --trust " +
        release.dist.integrity,
    )
  const source = new Map<string, string>()
  for (const [file, blob] of files)
    if (file === "package/starter.json" || file.startsWith("package/files/"))
      source.set(file.slice(8), await blob.text())
  return materialize(base, (file) => {
    const text = source.get(file)
    if (!text) throw Error("Missing starter file " + file)
    return text
  })
}
