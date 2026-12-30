import type { Config, Role } from "@vernjs/sdk"
export type Membership = { tenant: string; roles: string[]; permissions?: string[] }
export type Identity = {
  id: string
  name: string
  email: string
  platform: string[]
  memberships: Membership[]
}
export function grants(config: Config, names: string[], scope: Role["scope"]) {
  return [
    ...new Set(
      names.flatMap((key) => (config.roles[key]?.scope === scope ? config.roles[key].permissions : [])),
    ),
  ]
}
export function authorize(
  config: Config,
  user: Identity,
  scope: Role["scope"],
  tenant: string | undefined,
  action: string,
) {
  const permissions = user.memberships.find((m) => m.tenant === tenant)?.permissions
  if (scope === "organization" && permissions) return permissions.includes(action)
  const names =
    scope === "platform" ? user.platform : user.memberships.find((m) => m.tenant === tenant)?.roles
  return !!names && grants(config, names, scope).includes(action)
}
export function destinations(config: Config, user: Identity) {
  return Object.entries(config.applications).flatMap(([name, app]) => {
    const tenants = app.scope === "platform" ? [""] : user.memberships.map((m) => m.tenant)
    return tenants
      .filter((tenant) => authorize(config, user, app.scope, tenant, name + ":open"))
      .map((tenant) => ({
        name,
        tenant,
        links: app.links.filter((id) => authorize(config, user, "organization", tenant, id + ":read")),
      }))
  })
}

/** Build a request-scoped resolver from one tenant's units and grants for one identity. */
export function scopedRoles<R extends { id: string }>(
  units: readonly { id: string; parent?: string | null }[],
  roles: readonly R[],
  assignments: readonly { unit: string; role_id: string }[],
  inherited: readonly R[] = [],
) {
  const parents = new Map(units.map((u) => [u.id, u.parent]))
  const byId = new Map(roles.map((r) => [r.id, r]))
  const direct = new Map<string, R[]>()
  for (const assignment of assignments) {
    const role = byId.get(assignment.role_id)
    if (!role || !parents.has(assignment.unit)) throw Error("Unknown role or unit")
    const list = direct.get(assignment.unit) ?? []
    list.push(role)
    direct.set(assignment.unit, list)
  }
  const cache = new Map<string, readonly R[]>()
  return (unit: string): readonly R[] => {
    if (!parents.has(unit)) return []
    if (cache.has(unit)) return cache.get(unit)!
    const seen = new Set<string>()
    const result = new Set(inherited)
    let key: string | null | undefined = unit
    while (key) {
      if (seen.has(key) || !parents.has(key)) throw Error("Invalid unit hierarchy")
      seen.add(key)
      for (const role of direct.get(key) ?? []) result.add(role)
      key = parents.get(key)
    }
    const list = Array.from(result)
    cache.set(unit, list)
    return list
  }
}
