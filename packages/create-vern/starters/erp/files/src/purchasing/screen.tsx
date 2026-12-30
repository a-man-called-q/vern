import {
  SelectField,
  Combobox,
  FormSection,
  FormActions,
  NavigationGroup,
  DashboardGrid,
  DashboardPanel,
  Button,
  Input,
  NavItem,
  Sheet,
  ClipboardList,
  Plus,
  DataTable,
} from "@vernjs/ui"
import React, { useEffect, useState } from "react"
import { erpPermissions } from "./schema"
type Unit = { id: string; kind: string; parent?: string; permissions: string[] }
type Order = {
  id: string
  warehouse: string
  sku: string
  supplier: string
  price?: number
  quantity: number
  status: string
  revision: number
  actions: string[]
}
type State = {
  admin: boolean
  plan: string
  threshold: number
  locations: Unit[]
  units: Unit[]
  orders: Order[]
  roles: { id: string; permissions: string[]; ceiling: number }[]
  grants: { unit: string; role_id: string; email: string }[]
  stock: { warehouse: string; sku: string; quantity: number }[]
  journal: { po: string; event: string; debit: string; credit: string; amount: number }[]
  audit: {
    id: string
    actor: string
    action: string
    target: string
    happened: number
    detail?: string
  }[]
}
const currency = (n: number) => "Rp " + Number(n).toLocaleString("id-ID")
const label = (s: string) => s[0].toUpperCase() + s.slice(1)
const verbs: Record<string, string> = {
  submit: "Submit for approval",
  approve: "Approve order",
  finance: "Approve as finance",
  reject: "Reject order",
  revise: "Return to draft",
  receive: "Receive goods",
  invoice: "Record invoice",
  pay: "Record payment",
}
const states: Record<string, string> = {
  submitted: "Awaiting approval",
  review: "Finance review",
  invoiced: "Invoiced",
}
type AuditEvent = State["audit"][number]
const activityNames: Record<string, string> = {
  create: "Order created",
  edit: "Order revised",
  submit: "Submitted for approval",
  approve: "Order approved",
  finance: "Finance approved",
  reject: "Order rejected",
  revise: "Returned to draft",
  receive: "Goods received",
  invoice: "Invoice recorded",
  pay: "Payment recorded",
  assign: "Access updated",
  role: "Role saved",
  unit: "Unit added",
  subscribe: "Subscription updated",
  policy: "Approval policy updated",
  membership: "Membership updated",
}
function RecentActivity({ data, open }: { data: State; open: () => void }) {
  const [selected, choose] = useState<AuditEvent>()
  function describe(event: AuditEvent) {
    const order = data.orders.find((o) => o.id === event.target)
    if (order) return order.supplier + " / " + order.sku
    if (event.action === "assign" && event.detail) {
      const assignment = JSON.parse(event.detail)
      return assignment.email + " / " + label(assignment.unit)
    }
    return event.target
  }
  const eventTitle = (event: AuditEvent) => activityNames[event.action] ?? label(event.action)
  const time = (event: AuditEvent) => new Date(Number(event.happened))
  return (
    <DashboardPanel
      title="Recent activity"
      action={
        <Button variant="ghost" onClick={open}>
          View audit
        </Button>
      }
    >
      {data.audit.length ? (
        data.audit.slice(0, 5).map((event) => (
          <button key={event.id} className="v-link" onClick={() => choose(event)}>
            <div>
              <strong>{eventTitle(event)}</strong>
              <div
                style={{ fontWeight: 400, color: "var(--muted-foreground)", overflowWrap: "anywhere" }}
              >
                {describe(event)}
              </div>
            </div>
            <span>
              {time(event).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
            </span>
          </button>
        ))
      ) : (
        <p>No activity recorded.</p>
      )}
      {selected && (
        <Sheet title={eventTitle(selected)} onClose={() => choose(undefined)}>
          <dl>
            <div>
              <dt>Target</dt>
              <dd>{describe(selected)}</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{time(selected).toLocaleString()}</dd>
            </div>
            {selected.detail &&
              Object.entries(JSON.parse(selected.detail))
                .filter(([key]) => !["action", "email", "unit", "order"].includes(key))
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{label(key)}</dt>
                    <dd>{Array.isArray(value) ? value.join(", ") || "None" : String(value)}</dd>
                  </div>
                ))}
            <div>
              <dt>Actor ID</dt>
              <dd>
                <code>{selected.actor}</code>
              </dd>
            </div>
          </dl>
        </Sheet>
      )}
    </DashboardPanel>
  )
}
async function request(tenant: string, body?: object, key?: string) {
  const res = await fetch(
    "/api/erp/" + encodeURIComponent(tenant),
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": key! },
          body: JSON.stringify(body),
        }
      : {},
  )
  const data = await res.json()
  if (!res.ok) throw Error(data.error || "Request failed")
  return data
}
function Field({
  name,
  title,
  type = "text",
  initial,
  optional = false,
}: {
  name: string
  title: string
  type?: string
  initial?: number
  optional?: boolean
}) {
  return (
    <label>
      {title}
      <Input
        name={name}
        type={type === "slug" ? "text" : type}
        defaultValue={initial}
        required={!optional}
        min={type === "number" ? (initial === 0 ? 0 : 1) : undefined}
        pattern={type === "slug" ? "[a-z][a-z0-9\\-]{0,47}" : undefined}
      />
    </label>
  )
}
function OrderAmounts({ order }: { order?: Order }) {
  const [quantity, setQuantity] = useState(order?.quantity)
  const [price, setPrice] = useState(order?.price)
  const total = (quantity ?? 0) * (price ?? 0)
  return (
    <>
      <div className="v-pair">
        <label>
          Quantity
          <Input
            name="quantity"
            required
            min={1}
            type="number"
            defaultValue={order?.quantity}
            onChange={(e) => setQuantity(e.currentTarget.valueAsNumber)}
          />
        </label>
        <label>
          Unit price (IDR)
          <Input
            name="price"
            required
            min={1}
            type="number"
            defaultValue={order?.price}
            onChange={(e) => setPrice(e.currentTarget.valueAsNumber)}
          />
        </label>
      </div>
      <output>
        <span>Order total</span>
        <strong>
          {quantity && quantity > 0 && price && price > 0 && Number.isSafeInteger(total)
            ? currency(total)
            : "—"}
        </strong>
      </output>
    </>
  )
}
function Select({
  name,
  title,
  options,
  optional = false,
}: {
  name: string
  title: string
  options: string[]
  optional?: boolean
}) {
  return (
    <SelectField
      required={!optional}
      name={name}
      label={title}
      placeholder={optional ? "None" : "Select " + title.toLowerCase()}
      options={[
        ...(optional ? [{ label: "None", value: "-" }] : []),
        ...options.map((value) => ({ label: label(value), value })),
      ]}
    />
  )
}
function Plans({
  send,
  busy,
}: {
  send: (command: object, org: string) => Promise<boolean>
  busy: boolean
}) {
  const [organizations, setOrgs] = useState<string[]>()
  const [org, choose] = useState("")
  const [plan, update] = useState("")
  const [next, propose] = useState("")
  const [preview, review] = useState(false)
  const [problem, report] = useState("")
  const [loading, wait] = useState(false)
  useEffect(() => {
    fetch("/api/members")
      .then(async (r) => {
        if (!r.ok) throw Error()
        setOrgs(await r.json())
      })
      .catch(() => report("Could not load organizations."))
  }, [])
  async function load(tenant: string) {
    if (loading || !organizations?.includes(tenant)) return
    wait(true)
    report("")
    propose("")
    review(false)
    try {
      const res = await fetch("/api/erp/" + encodeURIComponent(tenant) + "/subscription")
      if (!res.ok) throw Error()
      update((await res.json()).plan)
      choose(tenant)
    } catch {
      report("Could not load this subscription. Check organization access.")
    } finally {
      wait(false)
    }
  }
  const suspended = plan === "suspended"
  const changes =
    next === "suspended"
      ? "All purchasing access will stop for this organization."
      : next === "operations"
        ? "Purchasing, receiving and stock will be available. Invoicing and the journal will be unavailable."
        : "Purchasing, invoicing, payment recording and the journal will be available."
  return (
    <FormSection title={org ? label(org) : "Organization"}>
      {problem && (
        <p role="alert" className="v-error">
          {problem}
        </p>
      )}
      {!org ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            load(String(new FormData(e.currentTarget).get("tenant")))
          }}
        >
          {organizations?.length ? (
            <Combobox
              name="tenant"
              label="Find an organization"
              required
              options={organizations.map((value) => ({ label: label(value), value }))}
              placeholder="Search by name"
            />
          ) : organizations ? (
            <p>No organizations with members yet.</p>
          ) : (
            !problem && <p role="status">Loading organizations</p>
          )}
          <FormActions>
            <Button disabled={loading || !organizations?.length}>View subscription</Button>
          </FormActions>
        </form>
      ) : (
        <>
          <div className="v-setting">
            <span>Current {suspended ? "status" : "plan"}</span>
            <strong>{label(plan)}</strong>
          </div>
          {preview ? (
            <>
              <h2>
                {next === "suspended" ? "Suspend purchasing access?" : "Switch to " + label(next) + "?"}
              </h2>
              <p>{changes}</p>
              <FormActions>
                <Button variant="outline" disabled={busy} onClick={() => review(false)}>
                  Cancel
                </Button>
                <Button
                  disabled={busy}
                  onClick={async () => {
                    if (await send({ action: "subscribe", plan: next }, org)) {
                      update(next)
                      propose("")
                      review(false)
                    }
                  }}
                >
                  {next === "suspended" ? "Suspend access" : "Apply plan"}
                </Button>
              </FormActions>
            </>
          ) : (
            <>
              <SelectField
                label={suspended ? "Activation plan" : "New plan"}
                options={["operations", "business"].map((value) => ({ value, label: label(value) }))}
                value={next && next !== "suspended" ? next : suspended ? "" : plan}
                onChange={(value) => propose(value === plan ? "" : value)}
              />
              {next && next !== "suspended" && <p>{changes}</p>}
              <FormActions>
                <Button
                  variant="outline"
                  onClick={() => {
                    choose("")
                    report("")
                  }}
                >
                  Change organization
                </Button>
                <Button disabled={!next || next === "suspended"} onClick={() => review(true)}>
                  Review changes
                </Button>
              </FormActions>
              {!suspended && (
                <div>
                  <Button
                    variant="destructive"
                    onClick={() => {
                      propose("suspended")
                      review(true)
                    }}
                  >
                    Suspend access
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </FormSection>
  )
}
type Entry = {
  id: string
  cells: (string | number | { text: string; value: number })[]
  detail: React.ReactNode
}
const amount = (value: number) => ({ text: currency(value), value })

function List({
  headers,
  rows,
  empty,
  label,
  onClose,
  actions,
}: {
  headers: string[]
  rows: Entry[]
  empty: string
  label: string
  onClose?: () => void
  actions?: React.ReactNode
}) {
  return (
    <DataTable<Entry>
      label={label}
      data={rows}
      facet={headers.includes("Status") ? "Status" : undefined}
      actions={actions}
      getRowId={(r) => r.id}
      columns={headers.map((header, i) => ({
        header,
        filterFn: "equalsString",
        accessorFn: (r: Entry) => {
          const cell = r.cells[i]
          return typeof cell === "object" ? cell.text : cell
        },
        sortingFn: (left, right) => {
          const a = left.original.cells[i],
            b = right.original.cells[i]
          if (typeof a === "object" && typeof b === "object") return a.value - b.value
          if (typeof a === "object") return -1
          if (typeof b === "object") return 1
          return String(a).localeCompare(String(b), undefined, { numeric: true })
        },
      }))}
      detail={(r) => r.detail}
      empty={empty}
      onClose={onClose}
    />
  )
}
export function Backoffice({
  tenant,
  membership,
  shell,
}: {
  tenant: string
  membership: React.ReactNode
  shell: (nav: React.ReactNode, section: string, body: React.ReactNode) => React.ReactNode
}) {
  const [data, set] = useState<State>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [notice, tell] = useState(""),
    [tab, select] = useState(tenant ? "Purchases" : "Subscriptions"),
    [creating, toggle] = useState(false)
  const [queue, filter] = useState("")
  const [editing, change] = useState("")
  const pending = React.useRef({ body: "", key: "" })
  useEffect(() => {
    let live = true
    if (tenant)
      request(tenant)
        .then((result) => {
          if (!live) return
          set(result)
          if (result.admin) select("Overview")
          else if (result.orders.some((o: Order) => o.actions.length)) filter("actionable")
        })
        .catch((e) => {
          if (live) fail(e.message)
        })
    return () => {
      live = false
    }
  }, [tenant])
  async function send(command: object, org = tenant) {
    if (busy) return false
    wait(true)
    fail("")
    tell("")
    const body = JSON.stringify([org, command])
    if (pending.current.body !== body) pending.current = { body, key: crypto.randomUUID() }
    try {
      await request(org, command, pending.current.key)
      if (tenant) set(await request(org))
      pending.current.body = ""
      tell("Changes saved")
      filter("")
      toggle(false)
      change("")
      return true
    } catch (e) {
      fail((e as Error).message)
      return false
    } finally {
      wait(false)
    }
  }
  function form(
    text: string,
    fields: React.ReactNode,
    command: (v: Record<string, string>, raw: FormData) => object,
  ) {
    return (
      <form
        className="v-edit"
        onSubmit={async (e) => {
          e.preventDefault()
          const f = e.currentTarget,
            raw = new FormData(f),
            v = Object.fromEntries(raw) as Record<string, string>
          if (await send(command(v, raw), tenant || v.tenant)) f.reset()
        }}
      >
        {fields}
        {creating ? (
          <div className="v-actions">
            <Button
              variant="outline"
              type="button"
              disabled={busy}
              onClick={() => {
                toggle(false)
                fail("")
              }}
            >
              Cancel
            </Button>
            <Button disabled={busy}>{text}</Button>
          </div>
        ) : (
          <Button disabled={busy}>{text}</Button>
        )}
      </form>
    )
  }
  const stockCounts = new Map<string, number>()
  for (const item of data?.stock ?? [])
    stockCounts.set(item.warehouse, (stockCounts.get(item.warehouse) ?? 0) + 1)
  const locations = data?.locations ?? []
  const has = (p: string) => locations.some((u) => u.permissions.includes(p))
  const createAt = locations
    .filter((l) => ["create", "read", "cost"].every((p) => l.permissions.includes(p)))
    .map((l) => l.id)
  const tabs = tenant
    ? [
        ...(data?.admin ? ["Overview"] : []),
        "Purchases",
        ...(has("inventory") ? ["Stock"] : []),
        ...(has("ledger") && has("cost") && data?.plan === "business" ? ["Journal"] : []),
        ...(data?.admin ? ["Organization", "Access", "Membership"] : []),
        ...(data?.admin || has("audit") ? ["Audit"] : []),
      ]
    : ["Subscriptions", "Membership"]
  const cost = has("cost")
  const nav = ["Operations", "Administration"].map((group) => {
    const items = tabs.filter(
      (t) => ["Overview", "Purchases", "Stock", "Journal"].includes(t) === (group === "Operations"),
    )
    return items.length ? (
      <NavigationGroup key={group} label={group}>
        {items.map((t) => (
          <NavItem
            key={t}
            iconKey={t === "Overview" ? "overview" : t}
            label={t}
            active={t === tab}
            onClick={() => {
              filter("")
              select(t)
              fail("")
              tell("")
              toggle(false)
              change("")
            }}
          />
        ))}
      </NavigationGroup>
    ) : null
  })
  const section = tab === "Purchases" ? "Purchase orders" : tab
  if (tenant && !data)
    return shell(
      nav,
      section,
      <div className="v-empty" role="status">
        {error || "Loading orders"}
      </div>,
    )
  const newOrder = createAt.length > 0 && (
    <Button
      onClick={() => {
        toggle(true)
        tell("")
        fail("")
      }}
    >
      <Plus />
      New order
    </Button>
  )
  return shell(
    nav,
    section,
    <section key={tab} className="v-section">
      {tab === "Membership" ? (
        membership
      ) : (
        <>
          {!creating && (error || notice) && (
            <div role="status" className={"v-message " + (error ? "v-error" : "")}>
              {error || notice}
            </div>
          )}
          {tab === "Subscriptions" && <Plans send={send} busy={busy} />}
          {data && tab === "Overview" && (
            <>
              <DashboardGrid>
                <DashboardPanel
                  title="Purchase orders"
                  action={
                    <Button variant="ghost" onClick={() => select("Purchases")}>
                      View orders
                    </Button>
                  }
                >
                  {data.orders.length ? (
                    [
                      "draft",
                      "submitted",
                      "review",
                      "approved",
                      "received",
                      "invoiced",
                      "paid",
                      "rejected",
                    ].map((status) => {
                      const n = data.orders.filter((o) => o.status === status).length
                      return n ? (
                        <button
                          type="button"
                          key={status}
                          className="v-link"
                          onClick={() => {
                            filter(status)
                            select("Purchases")
                          }}
                        >
                          {states[status] || label(status)}
                          <strong>{n}</strong>
                        </button>
                      ) : null
                    })
                  ) : (
                    <>
                      <p>
                        {locations.length
                          ? "No purchase orders yet."
                          : "Add a warehouse to begin purchasing."}
                      </p>
                      {locations.length ? (
                        <Button
                          onClick={() => {
                            select("Purchases")
                            toggle(true)
                          }}
                        >
                          New order
                        </Button>
                      ) : (
                        <Button onClick={() => select("Organization")}>Set up organization</Button>
                      )}
                    </>
                  )}
                </DashboardPanel>
                <DashboardPanel
                  title="Warehouses"
                  action={
                    <Button variant="ghost" onClick={() => select("Organization")}>
                      Manage units
                    </Button>
                  }
                >
                  {locations.length ? (
                    locations.map((w) => (
                      <button
                        key={w.id}
                        className="v-link"
                        onClick={() => {
                          filter(w.id)
                          select("Stock")
                        }}
                      >
                        {label(w.id)}
                        <span>
                          {stockCounts.get(w.id) ?? 0}{" "}
                          {(stockCounts.get(w.id) ?? 0) === 1 ? "SKU" : "SKUs"}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p>No warehouses configured.</p>
                  )}
                </DashboardPanel>
              </DashboardGrid>
              <RecentActivity data={data} open={() => select("Audit")} />
            </>
          )}
          {queue && (
            <div className="v-toolbar">
              <strong>
                {queue === "actionable" ? "Needs your action" : states[queue] || label(queue)}
              </strong>
              <Button variant="outline" onClick={() => filter("")}>
                Show all
              </Button>
            </div>
          )}
          {data && tab === "Purchases" && (
            <>
              {creating && (
                <Sheet
                  title="New purchase order"
                  onClose={() => {
                    if (!busy) {
                      toggle(false)
                      fail("")
                    }
                  }}
                >
                  {error && (
                    <p role="alert" className="v-error">
                      {error}
                    </p>
                  )}
                  {form(
                    "Create order",
                    <>
                      <Select title="Warehouse" name="warehouse" options={createAt} />
                      <Field name="supplier" title="Supplier" />
                      <Field name="sku" title="SKU" />
                      <OrderAmounts />
                    </>,
                    (v) => ({
                      ...v,
                      action: "create",
                      quantity: Number(v.quantity),
                      price: Number(v.price),
                    }),
                  )}
                </Sheet>
              )}
              {!data.orders.length ? (
                <div className="v-blank">
                  <ClipboardList />
                  <h2>No purchase orders</h2>
                  {data.admin && !locations.length ? (
                    <p>Add a warehouse in Organization to create an order.</p>
                  ) : (
                    newOrder && (
                      <>
                        <p>Create a draft for a supplier, then submit it for approval.</p>
                        {newOrder}
                      </>
                    )
                  )}
                </div>
              ) : (
                <List
                  label="Purchase orders"
                  actions={newOrder}
                  onClose={() => {
                    change("")
                    fail("")
                  }}
                  headers={[
                    "Supplier",
                    "SKU",
                    "Warehouse",
                    "Quantity",
                    ...(cost ? ["Total"] : []),
                    "Status",
                  ]}
                  rows={data.orders
                    .filter(
                      (o) =>
                        !queue || (queue === "actionable" ? o.actions.length > 0 : o.status === queue),
                    )
                    .map((o) => ({
                      id: o.id,
                      cells: [
                        o.supplier,
                        o.sku,
                        o.warehouse,
                        o.quantity,
                        ...(cost ? [o.price ? amount(o.price * o.quantity) : "Restricted"] : []),
                        states[o.status] || label(o.status),
                      ],
                      detail: (
                        <>
                          <dl>
                            {o.price && (
                              <div>
                                <dt>Unit price</dt>
                                <dd>{currency(o.price)}</dd>
                              </div>
                            )}
                            <div>
                              <dt>Order ID</dt>
                              <dd>
                                <code>{o.id}</code>
                              </dd>
                            </div>
                          </dl>
                          {error && (
                            <p role="alert" className="v-error">
                              {error}
                            </p>
                          )}

                          <div className="v-actions">
                            {o.actions.includes("edit") && (
                              <Button
                                variant="ghost"
                                onClick={() => change(editing === o.id ? "" : o.id)}
                              >
                                {editing === o.id ? "Cancel edit" : "Edit order"}
                              </Button>
                            )}
                            {o.actions
                              .filter((a) => a !== "edit" && editing !== o.id)
                              .sort((a, b) => Number(b === "reject") - Number(a === "reject"))
                              .map((a) => (
                                <Button
                                  key={a}
                                  disabled={busy}
                                  variant={a === "reject" ? "outline" : "default"}
                                  onClick={() => send({ action: a, order: o.id, revision: o.revision })}
                                >
                                  {verbs[a]}
                                </Button>
                              ))}
                          </div>
                          {editing === o.id &&
                            o.actions.includes("edit") &&
                            form(
                              "Save order",
                              <>
                                <label>
                                  Supplier
                                  <Input name="supplier" required defaultValue={o.supplier} />
                                </label>
                                <label>
                                  SKU
                                  <Input name="sku" required defaultValue={o.sku} />
                                </label>
                                <OrderAmounts order={o} />
                              </>,
                              (v) => ({
                                ...v,
                                action: "edit",
                                order: o.id,
                                revision: o.revision,
                                price: Number(v.price),
                                quantity: Number(v.quantity),
                              }),
                            )}
                        </>
                      ),
                    }))}
                  empty="No purchase orders"
                />
              )}
            </>
          )}
          {data && tab === "Stock" && (
            <List
              label="Stock"
              headers={["Warehouse", "SKU", "On hand"]}
              rows={data.stock
                .filter((r) => !queue || r.warehouse === queue)
                .map((r) => ({
                  id: JSON.stringify([r.warehouse, r.sku]),
                  cells: [r.warehouse, r.sku, r.quantity],
                  detail:
                    "Received from " +
                    data.orders.filter(
                      (o) =>
                        o.sku === r.sku &&
                        o.warehouse === r.warehouse &&
                        ["received", "invoiced", "paid"].includes(o.status),
                    ).length +
                    " visible orders",
                }))}
              empty="No goods received"
            />
          )}
          {data && tab === "Journal" && (
            <List
              label="Journal"
              headers={["Event", "Debit", "Credit", "Amount"]}
              rows={data.journal.map((j) => ({
                id: j.po + j.event,
                cells: [label(j.event), j.debit, j.credit, amount(j.amount)],
                detail: "Order ID " + j.po,
              }))}
              empty="No journal entries"
            />
          )}
          {data && tab === "Organization" && (
            <>
              {form(
                "Add unit",
                <>
                  <Field title="Unit ID" name="id" type="slug" />
                  <Select
                    name="kind"
                    title="Type"
                    options={["company", "branch", "department", "warehouse"]}
                  />
                  <Select
                    name="parent"
                    title="Parent"
                    optional
                    options={data.units.filter((u) => u.kind !== "warehouse").map((u) => u.id)}
                  />
                </>,
                (v) => ({
                  ...v,
                  action: "unit",
                  parent: v.parent === "-" ? undefined : v.parent || undefined,
                }),
              )}
              <List
                label="Organization units"
                headers={["Unit", "Type", "Parent"]}
                rows={data.units.map((u) => ({
                  id: u.id,
                  cells: [u.id, label(u.kind), u.parent || tenant],
                  detail:
                    "Direct children: " +
                    (data.units
                      .filter((child) => child.parent === u.id)
                      .map((child) => child.id)
                      .join(", ") || "None"),
                }))}
                empty="Start with a company, then add a branch and a warehouse."
              />
              <h2>Approval policy</h2>
              <p>
                Amounts above this threshold need a separate finance approval. Enter zero to use one
                approval.
              </p>
              {form(
                "Save threshold",
                <label>
                  Threshold (IDR)
                  <Input
                    name="threshold"
                    required
                    type="number"
                    min={0}
                    defaultValue={data.threshold}
                  />
                </label>,
                (v) => ({ action: "policy", threshold: Number(v.threshold) }),
              )}
            </>
          )}
          {data && tab === "Access" && (
            <>
              <h2>Roles</h2>
              {form(
                "Save role",
                <>
                  <Field title="Role ID" type="slug" name="id" />
                  <Field title="Approval limit (IDR)" name="ceiling" type="number" initial={0} />
                  <fieldset>
                    <legend>Permissions</legend>
                    {erpPermissions.map((p) => (
                      <label key={p}>
                        <Input type="checkbox" value={p} name="permission" />
                        {label(p)}
                      </label>
                    ))}
                  </fieldset>
                </>,
                (v, f) => ({
                  action: "role",
                  id: v.id,
                  ceiling: Number(v.ceiling),
                  permissions: f.getAll("permission"),
                }),
              )}
              <List
                label="Roles"
                headers={["Role", "Approval limit"]}
                rows={data.roles.map((r) => ({
                  id: r.id,
                  cells: [r.id, amount(r.ceiling)],
                  detail: r.permissions.map(label).join(", "),
                }))}
                empty="No custom roles"
              />
              <h2>Assignments</h2>
              <p>
                Replace roles for one unit and its descendants. Clear all roles to revoke that
                assignment.
              </p>
              {form(
                "Replace roles",
                <>
                  <Field title="Member email" name="email" type="email" />
                  <Select name="unit" title="Unit" options={data.units.map((u) => u.id)} />
                  <fieldset>
                    <legend>Roles</legend>
                    {data.roles.map((r) => (
                      <label key={r.id}>
                        <Input type="checkbox" name="role" value={r.id} />
                        {r.id}
                      </label>
                    ))}
                  </fieldset>
                </>,
                (v, f) => ({ action: "assign", email: v.email, unit: v.unit, roles: f.getAll("role") }),
              )}
              <List
                label="Assignments"
                headers={["Member", "Unit", "Role"]}
                rows={data.grants.map((g) => ({
                  id: JSON.stringify(g),
                  cells: [g.email, g.unit, g.role_id],
                  detail: data.roles.find((r) => r.id === g.role_id)?.permissions.join(", "),
                }))}
                empty="No scoped assignments"
              />
            </>
          )}
          {data && tab === "Audit" && (
            <List
              label="Audit events"
              headers={["Time", "Action", "Target"]}
              rows={data.audit.map((a) => ({
                id: a.id,
                cells: [
                  { value: Number(a.happened), text: new Date(Number(a.happened)).toLocaleString() },
                  label(a.action),
                  a.target,
                ],
                detail: (
                  <>
                    <p>Actor ID {a.actor}</p>
                    {a.detail && <code>{a.detail}</code>}
                  </>
                ),
              }))}
              empty="No events"
            />
          )}
        </>
      )}
    </section>,
  )
}
