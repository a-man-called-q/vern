import { Database } from "bun:sqlite"
import { Pool } from "pg"
import { betterAuth } from "better-auth"
import { getMigrations } from "better-auth/db/migration"
import { Hono } from "hono"
import { sql, type SQL } from "drizzle-orm"
import { drizzle as sqlite } from "drizzle-orm/bun-sqlite"
import { drizzle as postgres } from "drizzle-orm/node-postgres"
import { authorize, destinations, grants, type Identity } from "@vernjs/access"
import { schema, id, checkRecords, type Config } from "@vernjs/sdk"

export function platform(
  input: Config,
  env: Record<string, string | undefined> = process.env,
  validators: Record<string, (data: Readonly<Record<string, unknown>>) => unknown> = {},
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
  const local = db instanceof Database ? sqlite(db) : null
  const remote = db instanceof Pool ? postgres(db) : null
  async function query(q: SQL): Promise<Record<string, string>[]> {
    if (local) return local.all(q)
    return (await remote!.execute<Record<string, string>>(q)).rows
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
  async function assign(tenant: string, email: string, roles: string[]) {
    if (tenant) id.parse(tenant)
    if (
      !Array.isArray(roles) ||
      !roles.every((r) => config.roles[r]?.scope === (tenant ? "organization" : "platform"))
    )
      throw Error("Invalid roles")
    const [user] = await query(sql`SELECT id FROM "user" WHERE email=${email.trim().toLowerCase()}`)
    if (!user) throw Error("Unknown account")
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
      await assign(inv.tenant, inv.email, JSON.parse(inv.roles))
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
      memberships: rows
        .filter((r) => r.tenant)
        .map((r) => ({ tenant: r.tenant, roles: JSON.parse(r.roles) })),
    })
    await next()
  })
  app.get("/api/me", (c) => {
    const user = c.get("identity")
    return c.json({
      user,
      apps: destinations(config, user),
      roles: Object.keys(config.roles).filter((r) => config.roles[r].scope === "organization"),
      services: config.services,
      platform: grants(config, user.platform, "platform"),
      permissions: Object.fromEntries(
        user.memberships.map((m) => [m.tenant, grants(config, m.roles, "organization")]),
      ),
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
      await assign(id.parse(tenant), email, roles)
      return c.json({ ok: true })
    } catch {
      return c.json({ error: "Invalid account or roles" }, 400)
    }
  })
  app.on(["GET", "POST", "PUT", "DELETE"], "/api/data/:tenant/:service/:key?", async (c) => {
    const { tenant, service, key } = c.req.param()
    const action = (
      { GET: "read", POST: "create", PUT: "update", DELETE: "delete" } as Record<string, string>
    )[c.req.method]
    if (
      !Object.hasOwn(config.services, service) ||
      !authorize(config, c.get("identity"), "organization", tenant, service + ":" + action)
    )
      return c.json({ error: "Denied" }, 403)
    const where = sql`tenant=${tenant} AND service=${service}`
    if (action === "read")
      return c.json(
        (
          await query(
            sql`SELECT key_id,body FROM vern_records WHERE ${where} ORDER BY key_id DESC LIMIT 200`,
          )
        ).map((r) => ({ id: r.key_id, data: JSON.parse(r.body) })),
      )
    if (action !== "create" && !key) return c.json({ error: "Missing key" }, 400)
    let data
    if (action !== "delete") {
      try {
        const fields = config.services[service].fields
        const parsed = checkRecords(fields, await c.req.json())
        data = JSON.stringify(
          Object.hasOwn(validators, service)
            ? checkRecords(fields, await validators[service](parsed))
            : parsed,
        )
      } catch {
        return c.json({ error: "Invalid fields" }, 400)
      }
    }
    const rows = await query(
      action === "create"
        ? sql`INSERT INTO vern_records VALUES (${tenant},${service},${Bun.randomUUIDv7()},${data}) RETURNING key_id`
        : action === "update"
          ? sql`UPDATE vern_records SET body=${data} WHERE ${where} AND key_id=${key} RETURNING key_id`
          : sql`DELETE FROM vern_records WHERE ${where} AND key_id=${key} RETURNING key_id`,
    )
    return rows.length ? c.json({ id: rows[0].key_id }) : c.json({ error: "Missing" }, 404)
  })
  return {
    app,
    migrate,
    assign,
    account,
    invite,
    close: () => (db instanceof Pool ? db.end() : db.close()),
  }
}
