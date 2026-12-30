import type { Config, Plugin } from "./index"

export function resolvePlugins(plugins: Plugin[]) {
  const providers = new Map<string, string>()
  const ids = new Set<string>()
  for (const p of plugins) {
    if (ids.has(p.id)) throw Error("Duplicate plugin " + p.id)
    ids.add(p.id)
    for (const cap of p.provides) {
      if (providers.has(cap)) throw Error("Conflicting provider " + cap)
      providers.set(cap, p.id)
    }
  }
  const dependencies = new Map<string, string[]>()
  const ordering = new Map<string, string[]>()
  for (const p of plugins) {
    for (const cap of p.conflicts) {
      const other = providers.get(cap)
      if (other) throw Error(p.id + " conflicts with " + other + " (" + cap + ")")
    }
    const required = p.requires.map((cap) => {
      const provider = providers.get(cap)
      if (!provider) throw Error("Missing capability " + cap + " required by " + p.id)
      return provider
    })
    dependencies.set(p.id, [...new Set(required)])
    ordering.set(p.id, [...required, ...p.optional.flatMap((cap) => providers.get(cap) ?? [])])
  }
  const ordered: Plugin[] = []
  const done = new Set<string>()
  while (done.size < plugins.length) {
    const next = plugins.find((p) => !done.has(p.id) && ordering.get(p.id)!.every((d) => done.has(d)))
    if (!next) {
      const chain: string[] = []
      let current = plugins.find((p) => !done.has(p.id))!.id
      while (!chain.includes(current)) {
        chain.push(current)
        current = ordering.get(current)!.find((d) => !done.has(d))!
      }
      throw Error("Dependency cycle: " + [...chain.slice(chain.indexOf(current)), current].join(" -> "))
    }
    ordered.push(next)
    done.add(next.id)
  }
  return { ordered, dependencies, providers }
}

export function dependents(
  graph: Map<string, string[]>,
  target: string,
  active = new Set(graph.keys()),
) {
  const blocked = new Set([target])
  for (let previous = 0; previous < blocked.size; ) {
    previous = blocked.size
    for (const [key, deps] of graph)
      if (active.has(key) && deps.some((d) => blocked.has(d))) blocked.add(key)
  }
  blocked.delete(target)
  return [...blocked]
}

export type ModuleState = { plan: string; revision: number; settings: Record<string, boolean> }
export function moduleStatus(config: Config, state: ModuleState) {
  const enabled = new Set<string>()
  return (config.modules ?? []).map((m) => {
    const available = !m.plans.length || m.plans.includes(state.plan)
    const active =
      available && (state.settings[m.id] ?? m.defaultEnabled) && m.requires.every((d) => enabled.has(d))
    if (active) enabled.add(m.id)
    return { ...m, available, active }
  })
}
export function planModuleChange(config: Config, state: ModuleState, target: string, enable: boolean) {
  const catalog = moduleStatus(config, state)
  const graph = new Map(catalog.map((m) => [m.id, m.requires]))
  if (!graph.has(target)) throw Error("Unknown module " + target)
  const active = new Set(catalog.filter((m) => m.active).map((m) => m.id))
  const blockedBy = enable ? [] : dependents(graph, target, active)
  const required = new Set([target])
  if (enable) for (const key of required) for (const dep of graph.get(key)!) required.add(dep)
  const changes = catalog.filter((m) => required.has(m.id) && m.active !== enable)
  if (enable) for (const m of changes) if (!m.available) throw Error("Plan excludes " + m.id)
  const settings = { ...state.settings }
  if (!blockedBy.length) for (const m of changes) settings[m.id] = enable
  const after = moduleStatus(config, { ...state, settings })
  return {
    blockedBy,
    settings,
    changes: after.filter((m) => m.active !== active.has(m.id)).map((m) => m.id),
  }
}
