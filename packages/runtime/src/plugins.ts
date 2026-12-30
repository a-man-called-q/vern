import { resilientFetch } from "./resilience"
import { objectStorage } from "./storage"
import { deliveries } from "./business"
import { audit, notify } from "./tenants"
import { tenants, type Atomic } from "./tenants"
import { queue } from "./queue"
import type { Hono } from "hono"
import { sql } from "drizzle-orm"
import { type Identity } from "@vernjs/access"
import {
  id,
  type Config,
  type ToolDefinition,
  type Plugin,
  type RuntimePlugin,
  type RuntimeScope,
  type RuntimeHandler,
  type RuntimeMethod,
} from "@vernjs/sdk"

export type RuntimeEntry = {
  id: string
  actions: string[]
  env: string[]
  access?: NonNullable<Plugin["runtime"]>["access"]
  load: () => Promise<RuntimePlugin>
}
import { records, Denied, Missing, InvalidFields, type Query, type Validators } from "./records"
type Binding = { owner: string; action: string; handler: RuntimeHandler }
type Route = {
  owner: string
  action: string
  handler: (scope: RuntimeScope, request: Request) => Response | Promise<Response>
}
export function pluginHost(
  app: Hono<{ Variables: { identity: Identity } }>,
  config: Config,
  query: Query,
  validators: Validators,
  env: Record<string, string | undefined>,
  atomic: Atomic,
) {
  const rights = tenants(config, query)
  const objects = objectStorage(env)
  const durable = queue(query)
  const tools = new Map<string, Binding & { definition: ToolDefinition }>()
  const policies = new Map<string, RuntimeEntry["access"]>()
  const routes = new Map<string, Route>()
  const services = new Map<string, Binding>(),
    jobs = new Map<string, Binding>()
  const listeners = new Map<string, Binding[]>()
  const plugins: RuntimePlugin[] = []
  const schedules: Array<() => void> = []
  const timers: ReturnType<typeof setInterval>[] = []
  const pending = new Set<Promise<void>>()
  let closed = false,
    initialized = false
  function background(task: () => Promise<unknown>, label: string) {
    if (closed) throw Error("Runtime stopped")
    const work = Promise.resolve()
      .then(task)
      .then(
        () => {},
        () => {
          console.error("Plugin task failed", label)
        },
      )
      .finally(() => pending.delete(work))
    pending.add(work)
  }
  async function stop() {
    if (closed) return
    closed = true
    for (const timer of timers) clearInterval(timer)
    await Promise.all(pending)
    const errors = []
    for (const p of plugins.reverse())
      try {
        await p.stop?.()
      } catch (e) {
        errors.push(e)
      }
    if (errors.length) throw new AggregateError(errors, "Plugin shutdown failed")
  }
  async function start(entries: RuntimeEntry[]) {
    if (initialized || closed) throw Error("Runtime already initialized")
    initialized = true
    try {
      for (const entry of entries) {
        const owner = id.parse(entry.id)
        if (!config.plugins.includes(owner) || plugins.some((p) => p.id === owner))
          throw Error("Invalid runtime " + owner)
        policies.set(owner, entry.access)
        const plugin = await entry.load()
        if (plugin.id !== owner) throw Error("Runtime ID mismatch " + owner)
        plugins.push(plugin)
        let registering = true
        function check(action: string) {
          if (!registering || !entry.actions.includes(id.parse(action)))
            throw Error("Undeclared runtime action " + action)
        }
        function register(
          map: Map<string, Binding>,
          name: string,
          action: string,
          handler: RuntimeHandler,
        ) {
          check(action)
          const key = owner + "." + id.parse(name)
          if (map.has(key)) throw Error("Duplicate registration " + key)
          map.set(key, { owner, action, handler })
        }
        const log =
          (level: "info" | "warn" | "error") =>
          (...args: unknown[]) =>
            console[level]("[" + owner + "]", ...args)
        await plugin.setup({
          http: { fetch: resilientFetch() },
          env: Object.freeze(Object.fromEntries(entry.env.map((k) => [k, env[k]]))),
          logger: { info: log("info"), warn: log("warn"), error: log("error") },
          route(method: RuntimeMethod, path, { action, handler }) {
            check(action)
            if (
              !/^\/[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)*$/.test(path) ||
              !["GET", "POST", "PUT", "DELETE", "PATCH"].includes(method)
            )
              throw Error("Invalid route")
            const key = method + " " + owner + path
            if (routes.has(key)) throw Error("Duplicate route " + key)
            routes.set(key, { owner, action, handler })
          },
          services: { provide: (...args) => register(services, ...args) },
          tools: {
            register(definition, action, handler) {
              check(action)
              const name = owner + "." + id.parse(definition.name)
              if (tools.has(name)) throw Error("Duplicate tool")
              tools.set(name, { owner, action, handler, definition: { ...definition, name } })
            },
          },
          jobs: { register: (...args) => register(jobs, ...args) },
          events: {
            on(name, action, handler) {
              check(action)
              if (!/^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/.test(name)) throw Error("Expected plugin.event")
              if (!name.startsWith(owner + ".") && !entry.access?.events.includes(name))
                throw Error("Undeclared event " + name)
              listeners.set(name, [...(listeners.get(name) ?? []), { owner, action, handler }])
            },
          },
          schedule(ms, task) {
            if (!registering || !Number.isInteger(ms) || ms < 100 || ms > 2147483647)
              throw Error("Invalid interval")
            schedules.push(() => {
              let busy = false
              timers.push(
                setInterval(() => {
                  if (busy || closed) return
                  busy = true
                  background(async () => {
                    try {
                      await task()
                    } finally {
                      busy = false
                    }
                  }, owner)
                }, ms),
              )
            })
          },
        })
        registering = false
      }
      for (const { event, plugin } of config.subscriptions ?? []) {
        const bindings = listeners.get(event)?.filter((b) => b.owner === plugin) ?? []
        if (bindings.length !== 1) throw Error("Expected one listener for " + plugin + " " + event)
        const binding = bindings[0]
        jobs.set("event:" + plugin + ":" + event, {
          ...binding,
          async handler(scope, payload) {
            if (event.startsWith("records.")) {
              const { service } = (payload as { data: { service: string } }).data
              if (
                !policies.get(plugin)?.database.includes(service + ":read") ||
                !(await scope.permissions.has(service + ":read"))
              )
                throw new Denied()
            }
            return binding.handler(scope, payload)
          },
        })
      }
      for (const p of plugins) await p.start?.()
      for (const schedule of schedules) schedule()
      if (jobs.size) {
        let busy = false
        timers.push(
          setInterval(() => {
            if (busy || closed) return
            busy = true
            background(async () => {
              try {
                for (const [key, binding] of jobs) {
                  if (closed) return
                  await durable.drain(key, async (job) => {
                    const scope = await scopeFor(job.tenant, job.uid, binding, job.depth)
                    return binding.handler({ ...scope, jobId: job.id }, job.data)
                  })
                }
              } finally {
                busy = false
              }
            }, "job poll")
          }, 500),
        )
      }
    } catch (error) {
      await stop()
      throw error
    }
  }

  async function scopeFor(
    tenant: string,
    uid: string,
    { owner, action }: Pick<Binding, "owner" | "action">,
    depth = 0,
  ): Promise<RuntimeScope> {
    if (depth > 16) throw Error("Runtime unavailable")
    const permission = owner + ":run-" + action
    async function has(perm: string) {
      const [row] = await query(
        sql`SELECT roles FROM vern_members WHERE tenant=${tenant} AND uid=${uid}`,
      )
      const { permissions: allowed } = await rights.access(tenant, JSON.parse(row?.roles ?? "[]"))
      return allowed.includes(permission) && allowed.includes(perm)
    }
    async function requireGrant(perm = permission) {
      if (!(await has(perm))) throw new Denied()
    }
    await requireGrant()
    async function storageKey(key: string) {
      await requireGrant()
      id.parse(key)
      return sql`tenant=${tenant} AND uid=${uid} AND plugin=${owner} AND name=${key}`
    }
    async function invoke(binding: Binding, data: unknown) {
      await requireGrant()
      return binding.handler(await scopeFor(tenant, uid, binding, depth + 1), data)
    }
    return {
      tenant,
      user: { id: uid },
      permissions: { has },
      db: records(
        config,
        query,
        validators,
        tenant,
        async (perm) => {
          if (!policies.get(owner)?.database.includes(perm)) throw new Denied()
          await requireGrant(perm)
        },
        atomic,
        uid,
      ),
      audit: {
        async record(action, target, detail) {
          await requireGrant()
          if (
            typeof target !== "string" ||
            target.length > 256 ||
            JSON.stringify(detail ?? {}).length > 8192
          )
            throw Error("Invalid audit")
          await atomic([audit(tenant, uid, owner + "." + id.parse(action), target, detail)])
        },
      },
      notifications: {
        async send(message) {
          await requireGrant()
          if (typeof message !== "string" || !message.trim() || message.length > 1000)
            throw Error("Invalid notification")
          await atomic([notify(tenant, uid, owner + " · " + message)])
        },
      },
      tools: {
        async list() {
          const result = []
          for (const [name, b] of tools)
            if (policies.get(owner)?.tools.includes(name) && (await has(b.owner + ":run-" + b.action)))
              result.push(structuredClone(b.definition))
          return result
        },
        async call(name, data) {
          const tool = tools.get(name)
          if (!tool || !policies.get(owner)?.tools.includes(name)) throw new Denied()
          return invoke(tool, data)
        },
      },
      storage: {
        async get(key) {
          if (objects) {
            await storageKey(key)
            return objects(tenant, owner, uid, key).get()
          }
          const [row] = await query(
            sql`SELECT body FROM vern_plugin_storage WHERE ${await storageKey(key)}`,
          )
          return row ? Buffer.from(row.body, "base64") : null
        },
        async put(key, data) {
          await storageKey(key)
          if (!(data instanceof Uint8Array) || data.byteLength > 1048576) throw Error("Invalid blob")
          if (objects) return objects(tenant, owner, uid, key).put(data)
          await query(
            sql`INSERT INTO vern_plugin_storage VALUES (${tenant},${uid},${owner},${key},${Buffer.from(data).toString("base64")}) ON CONFLICT(tenant,uid,plugin,name) DO UPDATE SET body=excluded.body`,
          )
        },
        async delete(key) {
          if (objects) {
            await storageKey(key)
            return objects(tenant, owner, uid, key).delete()
          }
          await query(sql`DELETE FROM vern_plugin_storage WHERE ${await storageKey(key)}`)
        },
      },
      services: {
        async available(plugin, name) {
          const key = id.parse(plugin) + "." + id.parse(name)
          const target = services.get(key)
          if (!target || !(plugin === owner || policies.get(owner)?.services.includes(key)))
            return false
          return has(target.owner + ":run-" + target.action)
        },
        async call(plugin, name, data) {
          const key = id.parse(plugin) + "." + id.parse(name)
          if (plugin !== owner && !policies.get(owner)?.services.includes(key)) throw new Denied()
          const binding = services.get(key)
          if (!binding) throw new Missing()
          return invoke(binding, data)
        },
      },
      events: {
        async publish(name, data) {
          await requireGrant()
          const key = owner + "." + id.parse(name),
            event = Bun.randomUUIDv7()
          await atomic([
            audit(tenant, uid, key, event, {}, event),
            ...deliveries(config, tenant, uid, key, data, depth + 1, event),
          ])
          return event
        },
        async emit(name, data) {
          for (const binding of listeners.get(owner + "." + id.parse(name)) ?? [])
            await invoke(binding, structuredClone(data))
        },
      },
      jobs: {
        async enqueue(name, data) {
          const key = owner + "." + id.parse(name),
            binding = jobs.get(key)
          if (closed || !binding || depth >= 16) throw Error("Job unavailable")
          await requireGrant()
          await requireGrant(owner + ":run-" + binding.action)
          return durable.enqueue({ tenant, uid, handler: key, data, depth: depth + 1 })
        },
      },
    }
  }
  app.on(["GET", "POST", "PUT", "DELETE", "PATCH"], "/api/plugins/:tenant/:plugin/*", async (c) => {
    const { tenant, plugin } = c.req.param()
    const prefix = "/api/plugins/" + tenant + "/" + plugin + "/"
    if (!id.safeParse(tenant).success || !c.req.path.startsWith(prefix)) return c.notFound()
    const route = routes.get(c.req.method + " " + plugin + "/" + c.req.path.slice(prefix.length))
    if (!route || closed) return c.notFound()
    try {
      return await route.handler(await scopeFor(tenant, c.get("identity").id, route), c.req.raw)
    } catch (e) {
      if (e instanceof Denied) return c.json({ error: "Denied" }, 403)
      if (e instanceof InvalidFields) return c.json({ error: "Invalid fields" }, 400)
      if (e instanceof Missing) return c.notFound()
      console.error("Plugin request failed", plugin)
      return c.json({ error: "Plugin request failed" }, 500)
    }
  })
  return { start, stop }
}
