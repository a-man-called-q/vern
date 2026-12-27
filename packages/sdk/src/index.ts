import { z } from "zod"

export const id = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,47}$/)
  .refine(
    (v) => !["constructor", "prototype", "then", "node-modules", "node_modules"].includes(v),
    "Reserved name",
  )
const version = z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
const capability = z.string().regex(/^[a-z][a-z0-9.-]*@1$/)
const field = z.enum(["string", "number", "boolean"])
export const fields = z.record(id, field)
export const service = z.strictObject({ fields, database: z.boolean().default(true) })
export const app = z.strictObject({ scope: z.enum(["platform", "organization"]), links: z.array(id) })
export const permission = z.string().regex(/^[a-z][a-z0-9-]*:(read|create|update|delete|open|manage)$/)
export const role = z.strictObject({ scope: app.shape.scope, permissions: z.array(permission) })
// Plugins are data. No executable hooks are imported during discovery or planning.
export const plugin = z.strictObject({
  id,
  version,
  sdk: z.literal(1),
  description: z.string().max(500),
  provides: z.array(capability).default([]),
  requires: z.array(capability).default([]),
  env: z.array(z.string().regex(/^[A-Z][A-Z0-9_]{1,79}$/)).default([]),
  services: z.record(id, service).default({}),
  apps: z.record(id, app).default({}),
  roles: z.record(id, role).default({}),
  guides: z.record(id, z.string().max(20000)).default({}),
  generators: z.record(id, service).default({}),
  migrations: z.array(z.strictObject({ version, notice: z.string().max(500) })).default([]),
})
export const schema = z.strictObject({
  schema: z.literal(1),
  name: id,
  port: z.number().int().min(1024).max(65535),
  database: z.enum(["sqlite", "postgres"]),
  plugins: z.array(id),
  applications: z.record(id, app),
  services: z.record(id, service),
  roles: z.record(id, role),
})
export type Config = z.output<typeof schema>
export type Plugin = z.output<typeof plugin>
export type Fields = z.output<typeof fields>
export type Role = z.output<typeof role>
export const defineConfig = (config: Config) => schema.parse(config)
export const definePlugin = (config: z.input<typeof plugin>) => plugin.parse(config)
export const preset = z.enum(["minimal", "api", "saas", "internal"])
const generate = z.strictObject({
  op: z.literal("generate"),
  kind: z.enum(["app", "service", "role"]),
  name: id,
  scope: role.shape.scope.optional(),
  links: z.array(id).optional(),
  permissions: z.array(permission).optional(),
  fields: fields.optional(),
  using: id.optional(),
})
export const operation = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("sync") }),
  z.strictObject({ op: z.literal("upgrade") }),
  generate,
  z.strictObject({ op: z.literal("link"), app: id, service: id }),
  z.strictObject({ op: z.literal("grant"), role: id, permissions: z.array(permission).min(1) }),
  z.strictObject({ op: z.literal("add"), plugin: id }),
  z.strictObject({ op: z.literal("remove"), plugin: id }),
])
export type Operation = z.output<typeof operation>
export const verbs = ["read", "create", "update", "delete"] as const
export function permissionsFor(config: Config) {
  return [
    "members:manage",
    "organizations:manage",
    ...Object.keys(config.applications).map((a) => a + ":open"),
    ...Object.keys(config.services).flatMap((s) => verbs.map((v) => s + ":" + v)),
  ]
}
export function checkRecords(shape: Fields, input: unknown) {
  return z
    .strictObject(
      Object.fromEntries(
        Object.entries(shape).map(([k, t]) => [
          k,
          t === "boolean"
            ? z.boolean()
            : t === "number"
              ? z.number().finite()
              : z.string().trim().min(1).max(1024),
        ]),
      ),
    )
    .parse(input)
}

/** Bundle a default export as vern.mjs for explicit CLI execution. */
export type PluginContext = {
  event: "install" | "upgrade"
  previous?: string
  manifest: Plugin
  workspace: Config
}
export type PluginHook = (context: PluginContext) => Plugin | Promise<Plugin>
export function defineHook(hook: PluginHook) {
  return hook
}
