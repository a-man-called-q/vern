import { sql, type SQL } from "drizzle-orm"
import type { Hono } from "hono"
import { moduleStatus, planModuleChange, id, type ModuleState, type Config } from "@vernjs/sdk"
import { authorize, grants, type Identity } from "@vernjs/access"
import type { Query } from "./records"

export type Api = Hono<{ Variables: { identity: Identity } }>
export type Atomic = (statements: SQL[]) => Promise<void>
export class Conflict extends Error {}
export type State = ModuleState & { status: string }
export function tenants(config: Config, query: Query) {
  async function read(tenant: string): Promise<State> {
    const [row] = await query(sql`SELECT * FROM vern_tenants WHERE tenant=${tenant}`)
    return row
      ? {
          plan: row.plan,
          status: row.status,
          settings: JSON.parse(row.settings),
          revision: Number(row.revision),
        }
      : { plan: "basic", status: "active", settings: {}, revision: 0 }
  }
  async function access(tenant: string, roles: string[]) {
    const state = await read(tenant)
    const inactive = moduleStatus(config, state).filter((m) => !m.active)
    const filtered =
      state.status === "active" ? roles.filter((r) => !inactive.some((m) => m.roles.includes(r))) : []
    const denied = (permission: string) => {
      const [key, verb] = permission.split(":")
      if (verb === "manage" || verb === "view") return false
      return inactive.some((m) =>
        verb.startsWith("run-")
          ? key === m.id
          : verb === "open"
            ? m.apps.includes(key)
            : m.services.includes(key),
      )
    }
    return {
      roles: filtered,
      permissions: grants(config, filtered, "organization").filter((p) => !denied(p)),
      inactive,
    }
  }
  return { read, access }
}
export async function migrateTenants(query: Query) {
  for (const q of [
    sql`CREATE TABLE IF NOT EXISTS vern_tenants(tenant text PRIMARY KEY, plan text NOT NULL,status text NOT NULL,settings text NOT NULL,revision integer NOT NULL)`,
    sql`CREATE TABLE IF NOT EXISTS vern_audit(tenant text NOT NULL,event text NOT NULL,actor text NOT NULL,action text NOT NULL,target text NOT NULL,detail text NOT NULL,created bigint NOT NULL,PRIMARY KEY(tenant,event))`,
    sql`CREATE TABLE IF NOT EXISTS vern_notifications(tenant text NOT NULL,uid text NOT NULL,event text NOT NULL,message text NOT NULL,seen integer NOT NULL DEFAULT 0,PRIMARY KEY(tenant,uid,event))`,
    sql`CREATE TABLE IF NOT EXISTS vern_approvals(tenant text NOT NULL,service text NOT NULL,record text NOT NULL,status text NOT NULL,creator text NOT NULL,revision integer NOT NULL,PRIMARY KEY(tenant,service,record))`,
  ])
    await query(q)
}
export function audit(
  tenant: string,
  actor: string,
  action: string,
  target: string,
  detail: unknown = {},
  event = Bun.randomUUIDv7(),
) {
  return sql`INSERT INTO vern_audit VALUES(${tenant},${event},${actor},${action},${target},${JSON.stringify(detail)},${Date.now()}) RETURNING event`
}
export function notify(tenant: string, uid: string, message: string, event = Bun.randomUUIDv7()) {
  return sql`INSERT INTO vern_notifications(tenant,uid,event,message) VALUES(${tenant},${uid},${event},${message}) RETURNING event`
}
export function mountTenants(app: Api, config: Config, query: Query, atomic: Atomic) {
  const { read } = tenants(config, query)
  app.get("/api/members", async (c) => {
    if (!authorize(config, c.get("identity"), "platform", undefined, "organizations:manage"))
      return c.json({ error: "Denied" }, 403)
    const tenants = await query(
      sql`SELECT tenant FROM vern_members WHERE tenant<>'' UNION SELECT tenant FROM vern_tenants WHERE tenant<>'' ORDER BY tenant`,
    )
    c.header("Cache-Control", "no-store")
    return c.json(tenants.map((row) => row.tenant))
  })
  app.on(["GET", "POST"], "/api/modules/:tenant", async (c) => {
    const tenant = c.req.param("tenant"),
      user = c.get("identity")
    const admin = authorize(config, user, "platform", undefined, "organizations:manage")
    if (
      !id.safeParse(tenant).success ||
      (!admin && !authorize(config, user, "organization", tenant, "modules:manage"))
    )
      return c.json({ error: "Denied" }, 403)
    const state = await read(tenant)
    const modules = moduleStatus(config, state)
    if (c.req.method === "GET") return c.json({ ...state, modules })
    const body = await c.req.json<Record<string, any>>().catch(() => null)
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      (!body.module && body.plan === undefined && body.status === undefined)
    )
      return c.json({ error: "Invalid request" }, 400)
    const next = { ...state, revision: state.revision + 1 }
    if (body.module !== undefined) {
      if (typeof body.enabled !== "boolean" || !modules.some((m) => m.id === body.module))
        return c.json({ error: "Unknown module or setting" }, 400)
      try {
        const change = planModuleChange(config, state, body.module, body.enabled)
        if (change.blockedBy.length)
          return c.json(
            { error: "Required by " + change.blockedBy.join(", "), blockedBy: change.blockedBy },
            409,
          )
        next.settings = change.settings
      } catch {
        return c.json({ error: "Subscription excludes required module" }, 409)
      }
    } else {
      if (!admin) return c.json({ error: "Denied" }, 403)
      if (body.plan !== undefined) next.plan = body.plan
      if (body.status !== undefined) next.status = body.status
      const transitions: Record<string, string[]> = {
        active: ["suspended"],
        suspended: ["active", "archived"],
        archived: ["suspended", "deleted"],
        deleted: [],
      }
      if (
        !id.safeParse(next.plan).success ||
        state.status === "deleted" ||
        (state.status !== next.status && !transitions[state.status].includes(next.status))
      )
        return c.json({ error: "Invalid subscription or lifecycle change" }, 409)
    }
    if (state.status !== "active" && body.module !== undefined)
      return c.json({ error: "Inactive tenant" }, 409)
    const changes = moduleStatus(config, next)
      .filter((m, i) => m.active !== modules[i].active)
      .map((m) => ({ id: m.id, active: m.active }))
    const digest = new Bun.CryptoHasher("sha256")
      .update(JSON.stringify({ tenant, state, next, modules, changes }))
      .digest("hex")
    if (body.apply !== true) return c.json({ changes, digest, next })
    if (body.digest !== digest) return c.json({ error: "Stale preview" }, 409)
    try {
      await atomic([
        sql`INSERT INTO vern_tenants VALUES(${tenant},${next.plan},${next.status},${JSON.stringify(next.settings)},${next.revision})
       ON CONFLICT(tenant) DO UPDATE SET plan=excluded.plan,status=excluded.status,settings=excluded.settings,revision=excluded.revision WHERE vern_tenants.revision=${state.revision} RETURNING tenant`,
        audit(tenant, user.id, "tenant.changed", tenant, { before: state, after: next, changes }),
      ])
    } catch (e) {
      if (e instanceof Conflict) return c.json({ error: "Stale preview" }, 409)
      throw e
    }
    return c.json({ ...next, changes })
  })
  app.get("/api/audit/:tenant", async (c) => {
    const tenant = c.req.param("tenant"),
      user = c.get("identity")
    if (
      !authorize(config, user, "organization", tenant, "audit:view") &&
      !authorize(config, user, "platform", undefined, "organizations:manage")
    )
      return c.json({ error: "Denied" }, 403)
    return c.json(
      await query(sql`SELECT * FROM vern_audit WHERE tenant=${tenant} ORDER BY event DESC LIMIT 200`),
    )
  })
  app.on(["GET", "POST"], "/api/notifications/:tenant", async (c) => {
    const tenant = c.req.param("tenant"),
      user = c.get("identity")
    if (!user.memberships.some((m) => m.tenant === tenant && m.roles.length))
      return c.json({ error: "Denied" }, 403)
    if (c.req.method === "POST") {
      const event = (await c.req.json<{ event: string }>().catch(() => null))?.event
      if (typeof event !== "string") return c.json({ error: "Invalid ID" }, 400)
      await query(
        sql`UPDATE vern_notifications SET seen=1 WHERE tenant=${tenant} AND uid=${user.id} AND event=${event}`,
      )
    }
    return c.json(
      await query(
        sql`SELECT event,message,seen FROM vern_notifications WHERE tenant=${tenant} AND uid=${user.id} ORDER BY event DESC LIMIT 100`,
      ),
    )
  })
}
