import { mountAnalytics } from "./analytics"
import { mountBusiness } from "./business"
import { tenants, mountTenants, migrateTenants, Conflict, type Atomic } from "./tenants"
import { migrateJobs } from "./queue"
import { records, Denied, Missing, InvalidFields } from "./records"
import { pluginHost } from "./plugins"
export * from "./application"
export { tenantStore, type Query } from "@vernjs/database"
import { tenantStore } from "@vernjs/database"
import type { Application, Handler, ApplicationRouter } from "./application"
import { Database } from "bun:sqlite"
import { Pool } from "pg"
import { betterAuth } from "better-auth"
import { getMigrations } from "better-auth/db/migration"
import { Hono } from "hono"
import { sql, type SQL } from "drizzle-orm"
import { drizzle as sqlite } from "drizzle-orm/bun-sqlite"
import { drizzle as postgres } from "drizzle-orm/node-postgres"
import { authorize, destinations, grants, type Identity } from "@vernjs/access"
import { schema, id, type Config } from "@vernjs/sdk"

export function platform(
  input: Config,
  env: Record<string, string | undefined> = process.env,
  validators: Record<string, (data: Readonly<Record<string, unknown>>) => unknown> = {},
  application?: Application,
) {
  const config = schema.parse(input)
  const secret = env.BETTER_AUTH_SECRET
  const baseURL = env.APP_URL || "http://localhost:" + config.port
  if (
    !secret ||
    secret.length < 32 ||
    (env.NODE_ENV === "production" && !baseURL.startsWith("https://"))
  )
    throw Error("Set BETTER_AUTH_SECRET (32+ characters) and HTTPS APP_URL in production")
  if (config.database === "postgres" && !env.DATABASE_URL) throw Error("Missing DATABASE_URL")
  const db =
    config.database === "postgres"
      ? new Pool({ connectionString: env.DATABASE_URL })
      : new Database(env.SQLITE_PATH || "vern.sqlite")
  const extension = application?.({ config, store: tenantStore(db, env.NODE_ENV === "production") })
  const local = db instanceof Database ? sqlite(db) : null
  const remote = db instanceof Pool ? postgres(db) : null
  async function query(q: SQL): Promise<Record<string, string>[]> {
    if (local) return local.all(q)
    return (await remote!.execute<Record<string, string>>(q)).rows
  }
  const rights = tenants(config, query)
  const atomic: Atomic = async (statements) => {
    if (local) {
      local.transaction(
        (tx) => {
          for (const stmt of statements) if (!tx.all(stmt).length) throw new Conflict()
        },
        { behavior: "immediate" },
      )
    } else
      await remote!.transaction(async (tx) => {
        for (const stmt of statements) if (!(await tx.execute(stmt)).rows.length) throw new Conflict()
      })
  }
  const options = {
    database: db,
    secret,
    baseURL,
    emailAndPassword: { enabled: true },
    telemetry: { enabled: false },
  }
  const auth = betterAuth(options)
  async function migrate() {
    await extension?.migrate?.()
    await migrateJobs(query)
    await migrateTenants(query)
    await query(
      sql`CREATE TABLE IF NOT EXISTS vern_plugin_storage (tenant text NOT NULL, uid text NOT NULL, plugin text NOT NULL, name text NOT NULL, body text NOT NULL, PRIMARY KEY(tenant,uid,plugin,name))`,
    )
    await (await getMigrations(options)).runMigrations()
    await query(
      sql`CREATE TABLE IF NOT EXISTS vern_invites (digest text PRIMARY KEY,tenant text NOT NULL,email text NOT NULL,roles text NOT NULL,expires bigint NOT NULL)`,
    )
    await query(
      sql`CREATE TABLE IF NOT EXISTS vern_members (tenant text NOT NULL, uid text NOT NULL, roles text NOT NULL, PRIMARY KEY (tenant,uid))`,
    )
    await query(
      sql`CREATE TABLE IF NOT EXISTS vern_records (tenant text NOT NULL, service text NOT NULL, key_id text PRIMARY KEY, body text NOT NULL)`,
    )
  }
  async function drainEvents(handle?: Handler) {
    if (!extension?.drain) return 0
    const tenants = await query(sql`SELECT DISTINCT tenant FROM vern_members WHERE tenant<>''`)
    let count = 0
    const errors: unknown[] = []
    for (const row of tenants)
      try {
        count += await extension.drain(row.tenant, handle)
      } catch (e) {
        errors.push(e)
      }
    if (errors.length) throw new AggregateError(errors, "Failed to process tenant events")
    return count
  }
  async function assign(tenant: string, email: string, roles: string[], actor = "operator") {
    if (tenant) {
      id.parse(tenant)
      if (roles.length && (await rights.read(tenant)).status !== "active")
        throw Error("Inactive tenant")
    }
    if (
      !Array.isArray(roles) ||
      !roles.every((r) => config.roles[r]?.scope === (tenant ? "organization" : "platform"))
    )
      throw Error("Invalid roles")
    const [user] = await query(sql`SELECT id FROM "user" WHERE email=${email.trim().toLowerCase()}`)
    if (!user) throw Error("Unknown account")
    if (extension?.membership && tenant) return extension.membership(tenant, user.id, roles, actor)
    if (!roles.length)
      return query(sql`DELETE FROM vern_members WHERE tenant=${tenant} AND uid=${user.id}`)
    return query(
      sql`INSERT INTO vern_members VALUES (${tenant},${user.id},${JSON.stringify(roles)}) ON CONFLICT(tenant,uid) DO UPDATE SET roles=excluded.roles`,
    )
  }
  async function account(email: string, password: string) {
    return (await auth.api.signUpEmail({ body: { email, password, name: email.split("@")[0] } })).user
  }
  async function invite(tenant: string, email: string, roles: string[]) {
    id.parse(tenant)
    if ((await rights.read(tenant)).status !== "active") throw Error("Inactive tenant")
    if (
      !/^[^@\s]+@[^@\s]+$/.test(email) ||
      !roles.length ||
      !roles.every((r) => config.roles[r]?.scope === "organization")
    )
      throw Error("Invalid invitation")
    const token = crypto.randomUUID() + crypto.randomUUID()
    const digest = new Bun.CryptoHasher("sha256").update(token).digest("hex")
    await query(
      sql`INSERT INTO vern_invites VALUES (${digest},${tenant},${email.toLowerCase()},${JSON.stringify(roles)},${Date.now() + 86400000})`,
    )
    return token
  }
  const app = new Hono<{ Variables: { identity: Identity } }>()
  app.get("/healthz", (c) => c.json({ ok: true }))
  app.post("/api/auth/sign-out", (c) => auth.handler(c.req.raw))
  app.post("/api/auth/sign-in/email", (c) => auth.handler(c.req.raw))
  app.post("/api/accept", async (c) => {
    if (c.req.header("origin") !== new URL(baseURL).origin) return c.json({ error: "Origin" }, 403)
    try {
      const { password, token } = (await c.req.json()) as { password: string; token: string }
      if (
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 128 ||
        typeof token !== "string"
      )
        throw Error()
      const digest = new Bun.CryptoHasher("sha256").update(token).digest("hex")
      const [inv] = await query(
        sql`DELETE FROM vern_invites WHERE digest=${digest} AND expires>${Date.now()} RETURNING tenant,email,roles`,
      )
      if (!inv) throw Error()
      await account(inv.email, password)
      await assign(inv.tenant, inv.email, JSON.parse(inv.roles), "invitation")
      return c.json({ ok: true })
    } catch {
      return c.json({ error: "Invalid invitation or account" }, 400)
    }
  })
  app.use("/api/*", async (c, next) => {
    if (c.req.method !== "GET" && c.req.header("origin") !== new URL(baseURL).origin)
      return c.json({ error: "Origin" }, 403)
    const session = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!session) return c.json({ error: "Sign in required" }, 401)
    const rows = await query(sql`SELECT tenant,roles FROM vern_members WHERE uid=${session.user.id}`)
    const { id, name, email } = session.user
    c.set("identity", {
      id,
      name,
      email,
      platform: JSON.parse(rows.find((r) => !r.tenant)?.roles || "[]"),
      memberships: await Promise.all(
        rows
          .filter((r) => r.tenant)
          .map(async (r) => {
            const { roles, permissions } = await rights.access(r.tenant, JSON.parse(r.roles))
            return { tenant: r.tenant, roles, permissions }
          }),
      ),
    })
    await next()
  })
  mountTenants(app, config, query, atomic)
  mountAnalytics(app, config, query)
  mountBusiness(app, config, query, atomic)
  if (extension) {
    const router: ApplicationRouter = new Hono()
    router.use("*", async (c, next) => {
      const path = c.req.path.split("/")
      const tenant = path[3]
      if (!id.safeParse(tenant).success) return c.json({ error: "Invalid tenant" }, 400)
      const actor = c.get("identity")
      if (
        !actor.memberships.some((m) => m.tenant === tenant) &&
        !authorize(config, actor, "platform", undefined, "organizations:manage")
      )
        return c.json({ error: "Denied" }, 403)
      if ((await rights.read(tenant)).status !== "active")
        return c.json({ error: "Inactive tenant" }, 403)
      await next()
    })
    extension.mount(router)
    app.route("/api/" + config.application!.namespace, router)
  }
  app.get("/api/me", (c) => {
    const user = c.get("identity")
    return c.json({
      user,
      modules: !!config.modules?.length,
      analytics: !!config.metrics?.length,
      apps: destinations(config, user).map((d) => ({
        ...d,
        links: d.links.filter((s) =>
          ["read", "create"].some((verb) =>
            authorize(config, user, "organization", d.tenant, s + ":" + verb),
          ),
        ),
      })),
      roles: Object.keys(config.roles).filter((r) => config.roles[r].scope === "organization"),
      services: config.services,
      platform: grants(config, user.platform, "platform"),
      permissions: Object.fromEntries(user.memberships.map((m) => [m.tenant, m.permissions])),
    })
  })
  app.post("/api/members/:tenant", async (c) => {
    const tenant = c.req.param("tenant"),
      user = c.get("identity")
    if (
      !authorize(config, user, "platform", undefined, "organizations:manage") &&
      !authorize(config, user, "organization", tenant, "members:manage")
    )
      return c.json({ error: "Denied" }, 403)
    try {
      const { email, roles } = (await c.req.json()) as { email: string; roles: string[] }
      await assign(id.parse(tenant), email, roles, user.id)
      return c.json({ ok: true })
    } catch {
      return c.json({ error: "Invalid account or roles" }, 400)
    }
  })
  app.on(["GET", "POST", "PUT", "DELETE"], "/api/data/:tenant/:service/:key?", async (c) => {
    const { tenant, service, key } = c.req.param()
    const db = records(
      config,
      query,
      validators,
      tenant,
      async (permission) => {
        if (!authorize(config, c.get("identity"), "organization", tenant, permission))
          throw new Denied()
      },
      atomic,
      c.get("identity").id,
    )
    try {
      if (c.req.method === "GET") return c.json(await db.list(service))
      if (c.req.method !== "POST" && !key) return c.json({ error: "Missing key" }, 400)
      if (c.req.method === "DELETE") await db.delete(service, key!)
      else {
        const data = await c.req.json().catch(() => undefined)
        if (c.req.method === "POST")
          return c.json({
            id: await db.create(service, data),
            ...(config.services[service].approval
              ? { status: "draft", revision: 0, creator: true }
              : {}),
          })
        await db.update(service, key!, data)
      }
      return c.json({ id: key })
    } catch (e) {
      if (e instanceof Denied) return c.json({ error: "Denied" }, 403)
      if (e instanceof Missing) return c.json({ error: "Missing" }, 404)
      if (e instanceof InvalidFields) return c.json({ error: "Invalid fields" }, 400)
      throw e
    }
  })
  const plugins = pluginHost(app, config, query, validators, env, atomic)
  return {
    startPlugins: plugins.start,
    app,
    migrate,
    drainEvents,
    assign,
    account,
    invite,
    close: async () => {
      try {
        await plugins.stop()
      } finally {
        if (db instanceof Pool) await db.end()
        else db.close()
      }
    },
  }
}
