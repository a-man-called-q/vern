export * from "./modules"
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
export const service = z.strictObject({
  fields,
  approval: z.boolean().optional(),
  database: z.boolean().default(true),
})
export const app = z.strictObject({ scope: z.enum(["platform", "organization"]), links: z.array(id) })
export const permission = z
  .string()
  .regex(
    /^[a-z][a-z0-9-]*:(read|create|update|delete|approve|view|open|manage|run-[a-z][a-z0-9-]{0,47})$/,
  )
export const role = z.strictObject({ scope: app.shape.scope, permissions: z.array(permission) })
// Plugins are data. No executable hooks are imported during discovery or planning.
const metric = z.strictObject({
  id,
  service: id,
  label: z.record(z.string(), z.string().min(1).max(100)),
  aggregate: z.enum(["count", "sum", "avg", "min", "max"]),
  field: id.optional(),
  warnBelow: z.number().optional(),
})
export const plugin = z.strictObject({
  id,
  version,
  sdk: z.literal(1),
  description: z.string().max(500),
  runtime: z
    .strictObject({
      access: z
        .strictObject({
          database: z.array(permission).default([]),
          network: z.array(z.string().regex(/^[A-Z][A-Z0-9_]+$/)).default([]),
          tools: z.array(z.string().regex(/^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/)).default([]),
          services: z.array(z.string().regex(/^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/)).default([]),
          events: z.array(z.string().regex(/^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/)).default([]),
        })
        .optional(),
      subscriptions: z.array(z.string().regex(/^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/)).optional(),
      actions: z.array(id).refine((a) => new Set(a).size === a.length, "Duplicate action"),
    })
    .optional(),
  metrics: z.array(metric).optional(),
  optional: z.array(capability).default([]),
  conflicts: z.array(capability).default([]),
  tenant: z
    .strictObject({ defaultEnabled: z.boolean().default(false), plans: z.array(id).default([]) })
    .optional(),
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
const asset = z
  .string()
  .regex(/^\/(?!\/)[a-zA-Z0-9_./-]+$/)
  .refine((path) => !path.includes(".."), "Invalid public asset path")
const caption = z.string().trim().min(1).max(96)
export const presentation = z.strictObject({
  branding: z
    .strictObject({
      name: caption,
      logo: asset.optional(),
      darkLogo: asset.optional(),
      background: asset.optional(),
    })
    .optional(),
  home: z.record(id, z.record(id, id)).optional(),
  resources: z
    .record(
      id,
      z.strictObject({
        label: caption.optional(),
        singular: caption.optional(),
        group: caption.optional(),
        icon: id.optional(),
        fields: z
          .record(
            id,
            z.strictObject({
              label: caption.optional(),
              unit: caption.optional(),
              order: z.number().int().optional(),
              control: z.enum(["date", "currency", "switch", "number", "text"]).optional(),
              currency: z
                .string()
                .regex(/^[A-Z]{3}$/)
                .optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
})
export type Presentation = z.infer<typeof presentation>
export const schema = z.strictObject({
  presentation: presentation.optional(),
  schema: z.literal(1),
  name: id,
  port: z.number().int().min(1024).max(65535),
  database: z.enum(["sqlite", "postgres"]),
  plugins: z.array(id),
  metrics: z.array(metric.extend({ plugin: id })).optional(),
  subscriptions: z.array(z.strictObject({ plugin: id, event: z.string() })).optional(),
  modules: z
    .array(
      z.strictObject({
        id,
        description: z.string(),
        requires: z.array(id),
        plans: z.array(id),
        defaultEnabled: z.boolean(),
        services: z.array(id),
        apps: z.array(id),
        roles: z.array(id),
      }),
    )
    .optional(),
  application: z
    .strictObject({
      namespace: id.refine(
        (key) =>
          ![
            "data",
            "me",
            "auth",
            "members",
            "plugins",
            "approval",
            "notifications",
            "audit",
            "analytics",
            "modules",
            "accept",
          ].includes(key),
        "Reserved route",
      ),
      worker: z.boolean().default(false),
      screens: z.array(id).default([]),
      models: z.record(id, z.record(id, z.string().min(1))).default({}),
      workflows: z.record(id, z.record(id, z.array(id))).default({}),
      permissions: z.array(id).default([]),
    })
    .optional(),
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
// Only the structural subset consumed by the importer crosses the planner boundary.
const dimModel = z.object({
  version: z.literal("0.6"),
  elements: z.array(
    z.object({
      id: z.string(),
      kind: z.string(),
      role: z.string().optional(),
      form: z.string().optional(),
      fields: z.array(z.object({ id: z.string(), type: z.record(z.string(), z.unknown()) })).optional(),
    }),
  ),
  relations: z.array(z.object({ from: z.string(), to: z.string(), op: z.string() })),
})
export type DimModel = z.output<typeof dimModel>
export const operation = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("import-dim"), model: dimModel }),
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
    "modules:manage",
    "audit:view",
    "organizations:manage",
    ...Object.keys(config.services)
      .filter((k) => config.services[k].approval)
      .map((k) => k + ":approve"),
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

export { defineWorkflow } from "@vernjs/workflow"

// Starters declare project inputs. Only scaffolding consumes the file list.
export const starter = z.strictObject({
  version: z.literal(1),
  applications: schema.shape.applications,
  roles: schema.shape.roles,
  services: schema.shape.services,
  application: schema.shape.application,
  presentation: schema.shape.presentation,
  files: z
    .array(
      z
        .string()
        .regex(
          /^(README\.md|(?:apps|src|services)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:ts|tsx|css|json|md))$/,
        ),
    )
    .max(500),
  dependencies: z
    .record(
      z.string().regex(/^(@[a-z0-9-]+\/)?[a-z][a-z0-9-]*$/),
      z.union([version, z.literal("framework")]),
    )
    .default({}),
})

type MaybeAsync<T> = T | Promise<T>
export type RuntimeMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH"
export type RuntimeScope = {
  readonly tenant: string
  readonly user: { readonly id: string }
  permissions: { has(permission: string): Promise<boolean> }
  db: {
    list(service: string): Promise<{ id: string; data: Record<string, unknown> }[]>
    create(service: string, data: unknown): Promise<string>
    update(service: string, key: string, data: unknown): Promise<void>
    delete(service: string, key: string): Promise<void>
  }
  storage: {
    get(key: string): Promise<Uint8Array | null>
    put(key: string, data: Uint8Array): Promise<void>
    delete(key: string): Promise<void>
  }
  audit: { record(action: string, target: string, detail?: unknown): Promise<void> }
  notifications: { send(message: string): Promise<void> }
  events: {
    publish(name: string, data: unknown): Promise<string>
    emit(name: string, data: unknown): Promise<void>
  }
  services: {
    available(plugin: string, name: string): Promise<boolean>
    call(plugin: string, name: string, data: unknown): Promise<unknown>
  }
  readonly jobId?: string
  tools: { list(): Promise<ToolDefinition[]>; call(name: string, input: unknown): Promise<unknown> }
  jobs: { enqueue(name: string, data: unknown): Promise<string> }
}
export type ToolDefinition = { name: string; description: string; parameters: Record<string, unknown> }
export type RuntimeHandler = (scope: RuntimeScope, data: unknown) => MaybeAsync<unknown>
export type RuntimeContext = {
  http: {
    fetch(
      url: string,
      init?: RequestInit,
      options?: { timeout?: number; retries?: number },
    ): Promise<Response>
  }
  env: Readonly<Record<string, string | undefined>>
  logger: Pick<Console, "info" | "warn" | "error">
  route(
    method: RuntimeMethod,
    path: string,
    options: {
      action: string
      handler: (scope: RuntimeScope, request: Request) => MaybeAsync<Response>
    },
  ): void
  services: { provide(name: string, action: string, handler: RuntimeHandler): void }
  events: { on(event: string, action: string, handler: RuntimeHandler): void }
  tools: { register(tool: ToolDefinition, action: string, handler: RuntimeHandler): void }
  jobs: { register(name: string, action: string, handler: RuntimeHandler): void }
  schedule(intervalMs: number, task: () => MaybeAsync<void>): void
}
export type RuntimePlugin = {
  id: string
  setup(context: RuntimeContext): MaybeAsync<void>
  start?(): MaybeAsync<void>
  stop?(): MaybeAsync<void>
}
export function defineRuntimePlugin(plugin: RuntimePlugin): RuntimePlugin {
  return plugin
}
