import { scopedRoles, authorize, type Identity } from "@vernjs/access"
import { defineWorkflow, id, type Config } from "@vernjs/sdk"
import type { Application, Handler, Query, ApplicationRouter } from "@vernjs/runtime"
import { erpCommand, erpPermissions, type ErpCommand } from "./schema"
import { tables, indexes } from "./tables"

class Failure extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409 = 403,
  ) {
    super(message)
  }
}
function requireThat(
  value: unknown,
  message = "Access denied",
  status: 400 | 403 | 404 | 409 = 403,
): asserts value {
  if (!value) throw new Failure(message, status)
}
type Unit = { id: string; parent: string | null; kind: string }
type Role = { id: string; permissions: string[]; ceiling: number }
type Order = {
  id: string
  warehouse: string
  price: number
  quantity: number
  creator: string
  approver: string | null
  status: string
  revision: number
  sku: string
  supplier: string
  created: number
}
type Transition = Extract<ErpCommand, { order: string }>["action"]
async function context(q: Query, config: Config, tenant: string, user: Identity) {
  const admin = authorize(config, user, "organization", tenant, "members:manage")
  const [settings] = await q("SELECT plan,threshold FROM erp_plans WHERE tenant=?", tenant)
  const plan = settings?.plan ?? "suspended",
    threshold = Number(settings?.threshold ?? 0)
  const units = await q<Unit>("SELECT * FROM erp_units WHERE tenant=? ORDER BY id", tenant)
  const roles = (await q("SELECT * FROM erp_roles WHERE tenant=?", tenant)).map((r) => ({
    id: r.id,
    permissions: JSON.parse(r.permissions) as string[],
    ceiling: Number(r.ceiling),
  }))
  const assignments = await q<{ unit: string; role_id: string }>(
    "SELECT * FROM erp_grants WHERE tenant=? AND uid=?",
    tenant,
    user.id,
  )
  const rights = scopedRoles<Role>(
    units,
    roles,
    assignments,
    admin ? [{ id: "owner", permissions: [...erpPermissions], ceiling: Number.MAX_SAFE_INTEGER }] : [],
  )
  function can(unit: string, permission: string, amount = 0) {
    return rights(unit).some((r) => r.permissions.includes(permission) && r.ceiling >= amount)
  }
  const workflow = defineWorkflow<Order, Transition>(
    {
      draft: { submit: "submitted", edit: "draft" },
      submitted: {
        approve: (o) =>
          threshold > 0 && o.quantity * Number(o.price) > threshold ? "review" : "approved",
        reject: "rejected",
      },
      review: { finance: "approved", reject: "rejected" },
      rejected: { revise: "draft" },
      approved: { receive: "received" },
      received: { invoice: "invoiced" },
      invoiced: { pay: "paid" },
      paid: {},
    },
    (action, o) => allowed(o, action),
  )
  function allowed(o: Order, action: Transition) {
    if (!can(o.warehouse, "read")) return false
    const amount = Number(o.price) * o.quantity
    if (["approve", "reject", "finance"].includes(action)) {
      const permission = o.status === "review" ? "finance" : "approve"
      return (
        user.id !== o.creator &&
        user.id !== o.approver &&
        can(o.warehouse, permission, amount) &&
        can(o.warehouse, "cost")
      )
    }
    if (action === "edit")
      return user.id === o.creator && can(o.warehouse, "cost") && can(o.warehouse, "create")
    if (action === "submit" || action === "revise")
      return o.creator === user.id && can(o.warehouse, "submit")
    if (action === "invoice" || action === "pay")
      return (
        plan === "business" &&
        can(o.warehouse, action) &&
        can(o.warehouse, "cost") &&
        (action !== "pay" || o.creator !== user.id)
      )
    return can(o.warehouse, action)
  }
  return { admin, plan, threshold, units, roles, can, workflow }
}
type Context = Awaited<ReturnType<typeof context>>
async function dashboard(q: Query, tenant: string, user: Identity, x: Context) {
  const { admin, plan, units, roles, can, workflow } = x
  const visible = units.filter(
    (u) => admin || can(u.id, "read") || can(u.id, "inventory") || can(u.id, "ledger"),
  )
  const locations = visible
    .filter((u) => u.kind === "warehouse")
    .map((u) => ({ ...u, permissions: erpPermissions.filter((p) => can(u.id, p)) }))
  const rows = await q<Order>(
    "SELECT * FROM erp_orders WHERE tenant=? ORDER BY created DESC,id DESC",
    tenant,
  )
  const orders = rows
    .filter((o) => can(o.warehouse, "read"))
    .map((o) => ({
      id: o.id,
      sku: o.sku,
      supplier: o.supplier,
      warehouse: o.warehouse,
      quantity: o.quantity,
      status: o.status,
      revision: o.revision,
      ...(can(o.warehouse, "cost") ? { price: Number(o.price) } : {}),
      actions: workflow.actions(o.status, o),
    }))
  const stock = await q(
    "SELECT o.warehouse,o.sku,SUM(m.quantity) AS quantity FROM erp_movements m JOIN erp_orders o ON o.tenant=m.tenant AND o.id=m.po WHERE m.tenant=? GROUP BY o.warehouse,o.sku",
    tenant,
  )
  const entries =
    plan === "business"
      ? await q(
          "SELECT j.po,j.event,j.debit,j.credit,j.amount,o.warehouse FROM erp_journal j JOIN erp_orders o ON o.tenant=j.tenant AND o.id=j.po WHERE j.tenant=? ORDER BY o.created DESC",
          tenant,
        )
      : []
  const audit =
    admin || locations.some((l) => can(l.id, "audit"))
      ? await q(
          "SELECT a.id,a.target,a.actor,a.action,a.happened,a.detail,o.warehouse,b.summary FROM erp_audit a LEFT JOIN erp_orders o ON o.tenant=a.tenant AND o.id=a.target LEFT JOIN erp_activity b ON b.tenant=a.tenant AND b.event=a.id WHERE a.tenant=? ORDER BY a.happened DESC,a.id DESC",
          tenant,
        )
      : []
  return {
    admin,
    plan,
    locations,
    orders,
    stock: stock.filter((r) => can(r.warehouse, "inventory")),
    journal: entries.filter((r) => can(r.warehouse, "ledger") && can(r.warehouse, "cost")),
    audit: audit
      .filter((r) => admin || (r.warehouse && can(r.warehouse, "audit")))
      .map((r) => ({ ...r, detail: admin ? r.detail : undefined })),
    ...(admin
      ? {
          threshold: x.threshold,
          units,
          roles,
          grants: await q(
            'SELECT g.unit,g.role_id,u.email FROM erp_grants g JOIN "user" u ON u.id=g.uid WHERE g.tenant=? ORDER BY u.email,g.unit',
            tenant,
          ),
        }
      : {}),
  }
}
async function execute(q: Query, tenant: string, user: Identity, x: Context, c: ErpCommand) {
  const { admin, units, roles, can, workflow } = x
  const now = Date.now()
  let target = tenant
  switch (c.action) {
    case "subscribe":
      await q(
        "INSERT INTO erp_plans(tenant,plan,threshold) VALUES(?,?,0) ON CONFLICT(tenant) DO UPDATE SET plan=excluded.plan",
        tenant,
        c.plan,
      )
      break
    case "policy":
      requireThat(admin)
      await q("UPDATE erp_plans SET threshold=? WHERE tenant=?", c.threshold, tenant)
      break
    case "unit": {
      requireThat(admin)
      const parent = units.find((u) => u.id === c.parent)
      requireThat(
        c.kind === "company"
          ? !c.parent
          : c.kind === "branch"
            ? parent?.kind === "company"
            : c.kind === "department"
              ? parent?.kind === "branch"
              : parent?.kind === "branch" || parent?.kind === "department",
        "Invalid parent unit",
        400,
      )
      requireThat(!units.some((u) => u.id === c.id), "Unit already exists", 409)
      await q("INSERT INTO erp_units VALUES(?,?,?,?)", tenant, c.id, c.kind, c.parent ?? null)
      target = c.id
      break
    }
    case "role":
      requireThat(admin)
      await q(
        "INSERT INTO erp_roles VALUES(?,?,?,?) ON CONFLICT(tenant,id) DO UPDATE SET permissions=excluded.permissions,ceiling=excluded.ceiling",
        tenant,
        c.id,
        JSON.stringify(c.permissions),
        c.ceiling,
      )
      target = c.id
      break
    case "assign": {
      requireThat(admin)
      const [member] = await q(
        'SELECT m.uid FROM vern_members m JOIN "user" u ON u.id=m.uid WHERE m.tenant=? AND u.email=?',
        tenant,
        c.email,
      )
      requireThat(
        member &&
          units.some((u) => u.id === c.unit) &&
          c.roles.every((r) => roles.some((role) => role.id === r)),
        "Unknown member, unit or role",
        400,
      )
      await q("DELETE FROM erp_grants WHERE tenant=? AND uid=? AND unit=?", tenant, member.uid, c.unit)
      for (const role of new Set(c.roles))
        await q("INSERT INTO erp_grants VALUES(?,?,?,?)", tenant, member.uid, c.unit, role)
      target = member.uid
      break
    }
    case "create": {
      requireThat(
        units.some((u) => u.id === c.warehouse && u.kind === "warehouse") &&
          ["read", "cost", "create"].every((p) => can(c.warehouse, p)),
      )
      requireThat(Number.isSafeInteger(c.quantity * c.price), "Total exceeds safe integer range", 400)
      target = Bun.randomUUIDv7()
      await q(
        "INSERT INTO erp_orders(tenant,id,warehouse,supplier,creator,sku,quantity,price,status,revision,created) VALUES(?,?,?,?,?,?,?,?,'draft',0,?)",
        tenant,
        target,
        c.warehouse,
        c.supplier,
        user.id,
        c.sku,
        c.quantity,
        c.price,
        now,
      )
      break
    }
    default: {
      target = c.order
      const [o] = await q<Order>("SELECT * FROM erp_orders WHERE tenant=? AND id=?", tenant, target)
      requireThat(o && can(o.warehouse, "read"), "Order unavailable", 404)
      requireThat(o.revision === c.revision, "Order changed. Reload and try again.", 409)
      const status = workflow.transition(o.status, c.action, o)
      requireThat(status, "Transition denied")
      if (c.action === "edit") {
        requireThat(Number.isSafeInteger(c.quantity * c.price), "Total exceeds safe integer range", 400)
        await q(
          "UPDATE erp_orders SET supplier=?,sku=?,price=?,quantity=? WHERE tenant=? AND id=?",
          c.supplier,
          c.sku,
          c.price,
          c.quantity,
          tenant,
          target,
        )
      }
      const total = Number(o.price) * o.quantity
      const approver = c.action === "approve" ? user.id : c.action === "revise" ? null : o.approver
      const changed = await q(
        "UPDATE erp_orders SET status=?,approver=?,revision=revision+1 WHERE tenant=? AND id=? AND revision=? RETURNING id",
        status,
        approver,
        tenant,
        target,
        c.revision,
      )
      requireThat(changed.length, "Order changed", 409)
      if (c.action === "receive")
        await q("INSERT INTO erp_movements VALUES(?,?,?)", tenant, target, o.quantity)
      const posting: Partial<Record<Transition, string[]>> = {
        receive: ["Inventory", "Goods received"],
        invoice: ["Goods received", "Accounts payable"],
        pay: ["Accounts payable", "Cash"],
      }
      const accounts = posting[c.action]
      if (accounts)
        await q(
          "INSERT INTO erp_journal VALUES(?,?,?,?,?,?)",
          tenant,
          target,
          c.action,
          accounts[0],
          accounts[1],
          total,
        )
    }
  }
  return record(q, tenant, user.id, c.action, target, c)
}
async function record(
  q: Query,
  tenant: string,
  actor: string,
  action: string,
  target: string,
  detail: unknown,
) {
  const event = Bun.randomUUIDv7()
  await q(
    "INSERT INTO erp_audit VALUES(?,?,?,?,?,?,?)",
    tenant,
    event,
    actor,
    action,
    target,
    JSON.stringify(detail),
    Date.now(),
  )
  await q("INSERT INTO erp_outbox(tenant,event) VALUES(?,?)", tenant, event)
  return { id: target, event }
}

export const business: Application = ({ store, config }) => {
  const { transaction } = store
  const migrate = () => store.migrate("erp", tables, indexes)
  async function drain(tenant: string, handle?: Handler) {
    return transaction(tenant, async (q) => {
      const events = await q(
        "SELECT a.id,a.action,a.target,a.actor FROM erp_outbox b JOIN erp_audit a ON a.tenant=b.tenant AND a.id=b.event WHERE b.tenant=? AND b.processed IS NULL ORDER BY a.id LIMIT 100",
        tenant,
      )
      for (const event of events) {
        await handle?.({
          tenant,
          id: event.id,
          actor: event.actor,
          action: event.action,
          target: event.target,
        })
        await q(
          "INSERT INTO erp_activity VALUES(?,?,?) ON CONFLICT DO NOTHING",
          tenant,
          event.id,
          event.action + " " + event.target,
        )
        await q(
          "UPDATE erp_outbox SET processed=? WHERE tenant=? AND event=?",
          Date.now(),
          tenant,
          event.id,
        )
      }
      return events.length
    })
  }
  function mount(app: ApplicationRouter) {
    app.get("/:tenant/subscription", async (c) => {
      if (!authorize(config, c.get("identity"), "platform", undefined, "organizations:manage"))
        return c.json({ error: "Denied" }, 403)
      const tenant = c.req.param("tenant")
      const plan = await transaction(tenant, async (q) => {
        const [row] = await q("SELECT plan FROM erp_plans WHERE tenant=?", tenant)
        return row?.plan ?? "suspended"
      })
      c.header("Cache-Control", "no-store")
      return c.json({ plan })
    })
    app.on(["GET", "POST"], "/:tenant", async (c) => {
      const tenant = c.req.param("tenant"),
        user = c.get("identity")
      if (!id.safeParse(tenant).success) return c.json({ error: "Unknown tenant" }, 400)
      const write = c.req.method === "POST"
      const input = write ? erpCommand.safeParse(await c.req.json().catch(() => null)) : null
      if (input && !input.success) return c.json({ error: "Invalid command" }, 400)
      const cmd = input?.data
      const key = c.req.header("Idempotency-Key")
      if (write && (!key || !/^[a-zA-Z0-9-]{8,100}$/.test(key)))
        return c.json({ error: "Provide an idempotency key" }, 400)
      try {
        const result = await transaction(tenant, async (q) => {
          // Recheck membership inside the same transaction as the command.
          const [membership] = await q(
            "SELECT roles FROM vern_members WHERE tenant=? AND uid=?",
            tenant,
            user.id,
          )
          user.memberships = membership ? [{ tenant, roles: JSON.parse(membership.roles) }] : []
          const subscription = cmd?.action === "subscribe"
          requireThat(
            subscription
              ? authorize(config, user, "platform", undefined, "organizations:manage")
              : authorize(config, user, "organization", tenant, "backoffice:open"),
          )
          const x = await context(q, config, tenant, user)
          requireThat(subscription || x.plan !== "suspended", "ERP subscription inactive")
          if (!cmd) return dashboard(q, tenant, user, x)
          const payload = JSON.stringify(cmd)
          const [prior] = await q(
            "SELECT payload,result FROM erp_requests WHERE tenant=? AND actor=? AND request_id=?",
            tenant,
            user.id,
            key!,
          )
          if (prior) {
            requireThat(prior.payload === payload, "Request key reused", 409)
            return JSON.parse(prior.result)
          }
          const response = await execute(q, tenant, user, x, cmd)
          await q(
            "INSERT INTO erp_requests VALUES(?,?,?,?,?)",
            tenant,
            user.id,
            key!,
            payload,
            JSON.stringify(response),
          )
          return response
        })
        c.header("Cache-Control", "no-store")
        return c.json(result)
      } catch (e) {
        if (e instanceof Failure) return c.json({ error: e.message }, e.status)
        throw e
      }
    })
  }
  return {
    mount,
    migrate,
    drain,
    membership: (tenant: string, uid: string, roles: string[], actor: string) =>
      transaction(tenant, async (q) => {
        if (!roles.length) {
          await q("DELETE FROM erp_grants WHERE tenant=? AND uid=?", tenant, uid)
          await q("DELETE FROM vern_members WHERE tenant=? AND uid=?", tenant, uid)
        } else
          await q(
            "INSERT INTO vern_members VALUES(?,?,?) ON CONFLICT(tenant,uid) DO UPDATE SET roles=excluded.roles",
            tenant,
            uid,
            JSON.stringify(roles),
          )
        await record(q, tenant, actor, "membership", uid, { roles })
      }),
  }
}
