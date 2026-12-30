import { sql } from "drizzle-orm"
import { authorize } from "@vernjs/access"
import { defineWorkflow } from "@vernjs/workflow"
import { type Config } from "@vernjs/sdk"
import { audit, notify, Conflict, type Api, type Atomic } from "./tenants"
import type { Query } from "./records"

export function deliveries(
  config: Config,
  tenant: string,
  uid: string,
  name: string,
  data: unknown,
  depth = 1,
  event = Bun.randomUUIDv7(),
) {
  const payload = JSON.stringify({ event, name, data })
  if (Buffer.byteLength(payload) > 1048576 || depth > 16) throw Error("Invalid event")
  return (config.subscriptions ?? [])
    .filter((s) => s.event === name)
    .map(
      (s) =>
        sql`INSERT INTO vern_jobs(tenant,job_id,uid,handler,payload,depth,due) VALUES(${tenant},${Bun.randomUUIDv7()},${uid},${"event:" + s.plugin + ":" + name},${payload},${depth},${Date.now()}) RETURNING job_id`,
    )
}
export function recordEffects(
  config: Config,
  tenant: string,
  uid: string,
  service: string,
  key: string,
  verb: string,
  detail: unknown = {},
) {
  const event = Bun.randomUUIDv7()
  return [
    audit(tenant, uid, service + "." + verb, key, detail, event),
    ...deliveries(config, tenant, uid, "records." + verb, { service, key }, 1, event),
  ]
}
export function mountBusiness(app: Api, config: Config, query: Query, atomic: Atomic) {
  app.post("/api/approval/:tenant/:service/:key", async (c) => {
    const { tenant, service, key } = c.req.param()
    const user = c.get("identity")
    const can = (verb: string) => authorize(config, user, "organization", tenant, service + ":" + verb)
    if (!config.services[service]?.approval || !can("read")) return c.json({ error: "Denied" }, 403)
    const body = await c.req
      .json<{ action: string; revision: number; reason?: string }>()
      .catch(() => null)
    if (
      !body ||
      !Number.isInteger(body.revision) ||
      !["submit", "approve", "reject", "reopen"].includes(body.action)
    )
      return c.json({ error: "Invalid action" }, 400)
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 1000) : ""
    if (["reject", "reopen"].includes(body.action) && !reason)
      return c.json({ error: "Reason required" }, 400)
    const where = sql`tenant=${tenant} AND service=${service} AND record=${key}`
    const [row] = await query(sql`SELECT * FROM vern_approvals WHERE ${where}`)
    if (!row || Number(row.revision) !== body.revision) return c.json({ error: "Stale version" }, 409)
    const workflow = defineWorkflow<unknown, string>(
      {
        draft: { submit: "submitted" },
        rejected: { submit: "submitted" },
        submitted: { approve: "approved", reject: "rejected" },
        approved: { reopen: "draft" },
      },
      (action) =>
        action === "submit"
          ? row.creator === user.id && can("create")
          : row.creator !== user.id && can("approve"),
    )
    const next = workflow.transition(row.status, body.action, null)
    if (!next) return c.json({ error: "Transition denied" }, 403)
    try {
      await atomic([
        sql`UPDATE vern_approvals SET status=${next},revision=revision+1 WHERE ${where} AND revision=${body.revision} RETURNING record`,
        ...recordEffects(config, tenant, user.id, service, key, next, { reason, from: row.status }),
        notify(tenant, row.creator, service + " · " + key + " · " + next),
      ])
      return c.json({ status: next, revision: body.revision + 1 })
    } catch (e) {
      if (e instanceof Conflict) return c.json({ error: "Stale version" }, 409)
      throw e
    }
  })
}
