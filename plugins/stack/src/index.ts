import metadata from "../package.json"
import { definePlugin, defineConfig, verbs, type Config, type Plugin, type preset } from "@vernjs/sdk"
export const official: Plugin[] = [
  ["hono", "service.http@1", []],
  ["sqlite", "database.sql@1", []],
  ["postgres", "database.sql@1", []],
  ["drizzle", "storage.records@1", ["database.sql@1"]],
  ["better-auth", "auth.session@1", ["service.http@1", "database.sql@1"]],
  ["tanstack", "web.router@1", ["auth.session@1"]],
  ["docker", "deployment.compose@1", ["service.http@1"]],
].map(([name, cap, requires]) =>
  definePlugin({
    id: name as string,
    version: metadata.version,
    sdk: 1,
    description: String(cap),
    provides: [String(cap)],
    requires: requires as string[],
  }),
)
export function initial(
  name: string,
  kind: typeof preset._output,
  database: Config["database"] = "sqlite",
  port = 3000,
): Config {
  const web = kind === "saas" || kind === "internal"
  const records = kind !== "minimal"
  const apps: Config["applications"] = {}
  if (kind === "saas") {
    apps["global-admin"] = { scope: "platform", links: [] }
    apps.portal = { scope: "organization", links: ["orders"] }
  }
  if (web) apps["tenant-admin"] = { scope: "organization", links: ["orders"] }
  const view = kind === "saas" ? ["portal:open"] : []
  const manage = web ? ["tenant-admin:open"] : []
  return defineConfig({
    name,
    port,
    schema: 1,
    database,
    applications: apps,
    plugins: ["hono", database, "drizzle", "better-auth", ...(web ? ["tanstack"] : []), "docker"],
    services: records
      ? { orders: { fields: { title: "string", quantity: "number" }, database: true } }
      : {},
    roles: {
      admin: {
        scope: "platform",
        permissions: ["organizations:manage", ...(kind === "saas" ? ["global-admin:open"] : [])],
      },
      owner: {
        scope: "organization",
        permissions: [
          "members:manage",
          "modules:manage",
          "audit:view",
          ...manage,
          ...view,
          ...(records ? verbs.map((v) => "orders:" + v) : []),
        ],
      },
      operator: {
        scope: "organization",
        permissions: [
          ...manage,
          ...view,
          ...(records ? ["orders:read", "orders:create", "orders:update"] : []),
        ],
      },
      viewer: { scope: "organization", permissions: [...view, ...(records ? ["orders:read"] : [])] },
    },
  })
}
