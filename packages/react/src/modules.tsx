import React, { useState, useEffect } from "react"
import { Button, SelectField, Input } from "@vernjs/ui"

const labels = {
  en: {
    subscriptions: "Subscriptions",
    load: "Load tenant",
    tenant: "Tenant",
    plan: "Plan",
    status: "Status",
    preview: "Preview changes",
    modules: "Modules",
    analytics: "Analytics",
    notifications: "Notifications",
    audit: "Audit history",
    enable: "Enable",
    disable: "Disable",
    apply: "Apply changes",
    cancel: "Cancel",
    empty: "No entries yet.",
    loading: "Loading…",
    read: "Mark as read",
    excluded: "Unavailable on this plan",
    warning: "Below target",
    export: "Export CSV",
    failed: "Could not complete this request. Refresh and try again.",
  },
  id: {
    subscriptions: "Langganan",
    load: "Buka organisasi",
    tenant: "Organisasi",
    plan: "Paket",
    status: "Status",
    preview: "Tinjau perubahan",
    modules: "Modul",
    analytics: "Analitik",
    notifications: "Notifikasi",
    audit: "Riwayat audit",
    enable: "Aktifkan",
    disable: "Nonaktifkan",
    apply: "Simpan perubahan",
    cancel: "Batal",
    empty: "Belum ada data.",
    loading: "Memuat…",
    read: "Tandai dibaca",
    excluded: "Tidak tersedia dalam paket ini",
    warning: "Di bawah target",
    export: "Ekspor CSV",
    failed: "Permintaan gagal. Muat ulang lalu coba lagi.",
  },
}
export type Section = "subscriptions" | "modules" | "analytics" | "notifications" | "audit"
const locale = () =>
  typeof navigator !== "undefined" && navigator.language.startsWith("id") ? "id" : "en"
export const strings = () => labels[locale()]
type Module = { id: string; description: string; active: boolean; available: boolean }
type Change = { id: string; active: boolean }
type Metric = { id: string; label: Record<string, string>; value: number | null; warning: boolean }
type Notice = { event: string; message: string; seen: number }
type Audit = { event: string; created: number; actor: string; target: string; action: string }
async function send(path: string, data?: unknown) {
  const res = await fetch(
    "/api/" + path,
    data
      ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }
      : {},
  )
  const result = await res.json()
  if (!res.ok) throw Error(result.error || strings().failed)
  return result
}
export function TenantPage({
  section,
  tenant,
  admin = false,
}: {
  section: Section
  tenant: string
  admin?: boolean
}) {
  const path = section + "/" + tenant
  const t = strings()
  const [data, set] = useState<{
    plan?: string
    status?: string
    modules?: Module[]
    rows?: unknown[]
  }>()
  const [preview, show] = useState<{
    plan?: string
    status?: string
    module?: string
    enabled: boolean
    digest: string
    changes: Change[]
  }>()
  const [problem, fail] = useState("")
  const [busy, wait] = useState(false)
  useEffect(() => {
    let active = true
    send(path)
      .then((r) => {
        if (active) set(Array.isArray(r) ? { rows: r } : r)
      })
      .catch(() => {
        if (active) fail(t.failed)
      })
    return () => {
      active = false
    }
  }, [path, t])
  async function action(input: Record<string, unknown>) {
    fail("")
    wait(true)
    try {
      const result = await send(path, input)
      if (input.apply && admin) {
        show(undefined)
        set(await send(path))
      } else if (input.apply) location.reload()
      else if (section === "notifications") set({ rows: result })
      else show({ ...result, ...input })
    } catch (e) {
      fail(e instanceof Error ? e.message : t.failed)
      show(undefined)
    } finally {
      wait(false)
    }
  }
  const metrics = section === "analytics" ? ((data?.rows ?? []) as Metric[]) : []
  const csv = ["metric,value", ...metrics.map((m) => m.id + "," + (m.value ?? ""))].join("\n")
  return (
    <section className="v-tenant">
      <div className="v-actions">
        {metrics.length > 0 && (
          <a download="metrics.csv" href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}>
            {t.export}
          </a>
        )}
      </div>
      {problem && (
        <p role="alert" className="v-error">
          {problem}
        </p>
      )}
      {!data && !problem && <p role="status">{t.loading}</p>}
      {data?.modules && (
        <p>
          {tenant} · {data.plan} · {data.status}
        </p>
      )}
      {admin && data?.status && data.status !== "deleted" && (
        <form
          className="v-edit"
          key={data.plan + data.status}
          onSubmit={(e) => {
            e.preventDefault()
            const values = new FormData(e.currentTarget)
            action({ plan: values.get("plan"), status: values.get("status") })
          }}
        >
          <label>
            {t.plan}
            <Input required name="plan" defaultValue={data.plan} maxLength={48} />
          </label>
          <SelectField
            label={t.status}
            name="status"
            defaultValue={data.status}
            options={[
              data.status,
              ...(data.status === "active"
                ? ["suspended"]
                : data.status === "suspended"
                  ? ["active", "archived"]
                  : ["suspended", "deleted"]),
            ].map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))}
          />
          <Button disabled={busy || !!preview}>{t.preview}</Button>
        </form>
      )}
      {preview && (
        <div role="status">
          {preview.plan && (
            <p>
              {data?.plan} · {data?.status} → {preview.plan} · {preview.status}
            </p>
          )}
          {preview.status === "deleted" && (
            <p role="alert">
              {locale() === "id"
                ? "Penonaktifan permanen. Data tetap disimpan."
                : "Permanent deactivation. Stored data is retained."}
            </p>
          )}
          {preview.changes.map((m) => (
            <p key={m.id}>
              {m.active ? t.enable : t.disable} {m.id}
            </p>
          ))}
          <div className="v-actions">
            <Button disabled={busy} onClick={() => action({ ...preview, apply: true })}>
              {t.apply}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => show(undefined)}>
              {t.cancel}
            </Button>
          </div>
        </div>
      )}
      {data?.modules?.map((m) => (
        <div className="v-setting" key={m.id}>
          <div>
            <strong>{m.id}</strong>
            <p>{m.description}</p>
          </div>
          {m.available ? (
            <Button
              variant="ghost"
              disabled={busy || !!preview || data.status !== "active"}
              onClick={() => action({ module: m.id, enabled: !m.active })}
            >
              {m.active ? t.disable : t.enable} {m.id}
            </Button>
          ) : (
            <span>{t.excluded}</span>
          )}
        </div>
      ))}
      {data?.rows?.length === 0 && <p>{t.empty}</p>}
      {metrics.map((m) => (
        <div className="v-setting" key={m.id}>
          <span>{m.label[locale()] ?? m.label.en}</span>
          <strong>
            {m.value === null ? "—" : m.value.toLocaleString(locale())} {m.warning && t.warning}
          </strong>
        </div>
      ))}
      {section === "notifications" &&
        (data?.rows as Notice[])?.map((n) => (
          <div key={n.event} className="v-setting">
            <span>{n.message}</span>
            {!n.seen && (
              <Button variant="ghost" disabled={busy} onClick={() => action({ event: n.event })}>
                {t.read}
              </Button>
            )}
          </div>
        ))}
      {section === "audit" &&
        (data?.rows as Audit[])?.map((a) => (
          <div key={a.event} className="v-setting">
            <div>
              <strong>{a.action}</strong>
              <p>
                {a.target} · {a.actor}
              </p>
            </div>
            <time>{new Date(Number(a.created)).toLocaleString(locale())}</time>
          </div>
        ))}
    </section>
  )
}
export function Approval({
  path,
  row,
  permissions,
}: {
  path: string
  row: { id: string; status?: string; revision?: number; creator?: boolean }
  permissions: string[]
}) {
  const [reason, set] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false)
  if (!row.status) return null
  const service = path.split("/")[2]
  const actions =
    row.creator &&
    permissions.includes(service + ":create") &&
    ["draft", "rejected"].includes(row.status)
      ? ["submit"]
      : !row.creator && permissions.includes(service + ":approve")
        ? row.status === "submitted"
          ? ["approve", "reject"]
          : row.status === "approved"
            ? ["reopen"]
            : []
        : []
  return (
    <div>
      <p>
        {row.status} · v{row.revision}
      </p>
      {actions.some((a) => ["reject", "reopen"].includes(a)) && (
        <label>
          Reason for rejection or reopening
          <Input value={reason} onChange={(e) => set(e.target.value)} />
        </label>
      )}
      <div className="v-actions">
        {actions.map((action) => (
          <Button
            key={action}
            disabled={busy || (["reject", "reopen"].includes(action) && !reason.trim())}
            onClick={async () => {
              wait(true)
              try {
                await send(path.replace(/^data/, "approval") + "/" + row.id, {
                  action,
                  reason,
                  revision: row.revision,
                })
                location.reload()
              } catch (e) {
                fail((e as Error).message)
                wait(false)
              }
            }}
          >
            {action[0].toUpperCase() + action.slice(1)}
          </Button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

export function Subscriptions() {
  const [tenant, choose] = useState("")
  const t = strings()
  return (
    <section>
      <form
        className="v-edit"
        onSubmit={(e) => {
          e.preventDefault()
          choose(String(new FormData(e.currentTarget).get("tenant")))
        }}
      >
        <label>
          {t.tenant}
          <Input required name="tenant" pattern="[a-z][a-z0-9\\-]*" maxLength={48} />
        </label>
        <Button>{t.load}</Button>
      </form>
      {tenant && <TenantPage key={tenant} section="modules" tenant={tenant} admin />}
    </section>
  )
}
