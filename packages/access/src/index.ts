import type { Config, Role } from "@vernjs/sdk"
export type Membership = { tenant: string; roles: string[] }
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
