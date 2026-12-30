import { id, type Config, type DimModel, type Fields } from "@vernjs/sdk"
import { isDeepStrictEqual } from "node:util"

function fieldType(type: Record<string, unknown>, path: string): Fields[string] {
  if (Object.keys(type).length === 1) {
    switch (type.primitive) {
      case "string":
        return "string"
      case "float":
        return "number"
      case "bool":
        return "boolean"
    }
  }
  throw Error("Unsupported Dim field " + path + ": " + JSON.stringify(type))
}

// Import a bounded module, never infer access grants from architecture relationships.
export function importDim(config: Config, view: Config, model: DimModel) {
  const names = new Set<string>()
  const services = new Map<string, string>()
  const containers = model.elements.filter((e) => e.kind === "container")
  function project(path: string) {
    const name = id.parse(path.split(".").at(-1))
    if (names.has(name)) throw Error("Duplicate Dim project " + name)
    names.add(name)
    return name
  }
  for (const container of containers.filter((e) => e.role === "service")) {
    const name = project(container.id)
    const records = model.elements.filter(
      (e) => e.kind === "code" && e.form === "record" && e.id.startsWith(container.id + "."),
    )
    if (records.length !== 1 || !records[0].fields?.length)
      throw Error("Expected one non-empty Dim record in " + container.id)
    const fields: Fields = {}
    for (const field of records[0].fields) {
      const key = id.parse(field.id)
      if (Object.hasOwn(fields, key)) throw Error("Duplicate Dim field " + key)
      fields[key] = fieldType(field.type, records[0].id + "." + key)
    }
    const service = { fields, database: true }
    if (view.services[name]) {
      if (!isDeepStrictEqual(config.services[name], service)) throw Error("Conflicting service " + name)
    } else config.services[name] = service
    services.set(container.id, name)
  }
  if (!services.size) throw Error("Expected a Dim service container")
  for (const container of containers.filter((e) => e.role === "app")) {
    const links = new Set<string>()
    for (const relation of model.relations) {
      if (relation.op !== "call" || relation.from !== container.id) continue
      const service = services.get(relation.to)
      if (service) links.add(service)
    }
    if (!links.size) throw Error("Expected direct Dim call to a service from " + container.id)
    const name = project(container.id)
    const app = { scope: "organization" as const, links: [...links].sort() }
    if (view.applications[name]) {
      if (!isDeepStrictEqual(config.applications[name], app)) throw Error("Conflicting app " + name)
    } else config.applications[name] = app
    if (!config.plugins.includes("tanstack")) config.plugins.push("tanstack")
  }
}
