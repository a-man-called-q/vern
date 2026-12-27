import React, { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router"
import { styles } from "./styles"

type Account = {
  user: { name: string; email: string }
  apps: { name: string; tenant: string; links: string[] }[]
  services: Record<string, { fields: Record<string, string> }>
  permissions: Record<string, string[]>
  platform: string[]
  roles: string[]
}
type Screens = Record<string, React.ComponentType<{ tenant: string }>>
type Row = { id: string; data: Record<string, unknown> }
const title = (s: string) => s.replaceAll("-", " ").replace(/^./, (c) => c.toUpperCase())
const destination = (a: Account["apps"][number]) => "/apps/" + a.name + "/?tenant=" + a.tenant
const appLabel = (a: Account["apps"][number]) =>
  [title(a.tenant), title(a.name)].filter(Boolean).join(" / ")
async function api(url: string, data?: unknown) {
  const res = await fetch(
    "/api/" + url,
    data === undefined
      ? {}
      : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) },
  )
  if (res.status === 401 && url === "me") return null
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "Too many attempts. Try again later."
        : res.status >= 500
          ? "Service unavailable. Try again."
          : url === "auth/sign-in/email"
            ? "Check your email and password."
            : url === "accept"
              ? "Check the invitation code or request a new one."
              : res.status === 403
                ? "You don’t have permission for this action."
                : url.startsWith("members/")
                  ? "Check the account email and role."
                  : "Check the fields and try again.",
    )
  return res.json()
}
function Brand({ name }: { name: string }) {
  return (
    <div className="v-brand">
      <svg width="28" height="26" viewBox="0 0 28 26" aria-hidden="true">
        <path fill="currentColor" d="M0 2h7.5l7 15-3.6 7H10zm10.5 0H18l-3.8 8zM21 2h7L17.5 24h-4z" />
      </svg>
      {title(name)}
    </div>
  )
}
function Password({ invite }: { invite: boolean }) {
  const [shown, toggle] = useState(false)
  return (
    <div className="v-field">
      <label htmlFor="password">{invite ? "New password" : "Password"}</label>
      <div className="v-password">
        <input
          id="password"
          name="password"
          type={shown ? "text" : "password"}
          required
          autoComplete={invite ? "new-password" : "current-password"}
          minLength={invite ? 12 : undefined}
          maxLength={128}
          placeholder={invite ? "At least 12 characters" : undefined}
        />
        <button
          type="button"
          className="v-text"
          aria-label={shown ? "Hide password" : "Show password"}
          onClick={() => toggle(!shown)}
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M2 12Q12 -4 22 12Q12 28 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {shown && <path d="M3 3L21 21" />}
          </svg>
        </button>
      </div>
    </div>
  )
}
function useAction() {
  const [busy, wait] = useState(false),
    [error, fail] = useState("")
  function submit(run: (values: Record<string, string>) => Promise<void>) {
    return async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      if (busy) return
      const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
      wait(true)
      fail("")
      try {
        await run(values)
      } catch (err) {
        fail(err instanceof TypeError ? "Check your connection and try again." : (err as Error).message)
      } finally {
        wait(false)
      }
    }
  }
  return { busy, error, fail, submit }
}
function Auth({
  name,
  ready,
  problem,
  onLogin,
}: {
  name: string
  ready: boolean
  problem: string
  onLogin: () => Promise<void>
}) {
  const [invite, mode] = useState(false),
    [created, success] = useState(false)
  const { busy, error, fail, submit } = useAction()
  return (
    <div className="v-auth" aria-busy={!ready} style={{ visibility: ready ? "visible" : "hidden" }}>
      <div className="v-box">
        <Brand name={name} />
        <h1>{invite ? "Accept invitation" : "Sign in"}</h1>
        <form
          key={String(invite)}
          onSubmit={submit(async (values) => {
            if (invite) {
              await api("accept", values)
              mode(false)
              success(true)
              return
            }
            success(false)
            await api("auth/sign-in/email", values)
            await onLogin()
          })}
        >
          {invite ? (
            <label>
              Invitation code
              <input required name="token" autoComplete="one-time-code" />
            </label>
          ) : (
            <label>
              Email
              <input required type="email" name="email" autoComplete="username" autoCapitalize="none" />
            </label>
          )}
          <Password invite={invite} />
          <button className="v-primary" disabled={busy || !ready}>
            {invite ? "Create account" : "Sign in"}
          </button>
        </form>
        <div className="v-message" role="status">
          {error || problem ? (
            <span className="v-error">{error || problem}</span>
          ) : created ? (
            "Account created. Sign in with your email."
          ) : null}
        </div>
        <button
          className="v-text v-switch"
          disabled={busy}
          onClick={() => {
            mode(!invite)
            fail("")
            success(false)
          }}
        >
          {invite ? "Back to sign in" : "Use an invitation code"}
        </button>
      </div>
    </div>
  )
}
function Records({
  service,
  path,
  fields,
  permissions,
}: {
  service: string
  path: string
  fields: Record<string, string>
  permissions: string[]
}) {
  const [rows, list] = useState<Row[]>(),
    [problem, report] = useState(""),
    [editing, edit] = useState(false),
    [detail, open] = useState("")
  const { busy, error, fail, submit } = useAction()
  const readable = permissions.includes(service + ":read")
  const columns = Object.keys(fields)
  const action = service === "orders" ? "Create order" : "Create record"
  useEffect(() => {
    let active = true
    if (readable)
      api(path)
        .then((data) => {
          if (active) list(data)
        })
        .catch(() => {
          if (active) report("Could not load records. Try refreshing the page.")
        })
    return () => {
      active = false
    }
  }, [path, readable])
  return (
    <section>
      <div className="v-heading">
        <h1>{title(service)}</h1>
        {permissions.includes(service + ":create") && !editing && (
          <button className="v-primary" onClick={() => edit(true)}>
            {service === "orders" ? "New order" : "New record"}
          </button>
        )}
      </div>
      {editing && (
        <form
          className="v-edit"
          onSubmit={submit(async (values) => {
            const data = Object.fromEntries(
              Object.entries(values).map(([k, v]) => [
                k,
                fields[k] === "number" ? Number(v) : fields[k] === "boolean" ? v === "true" : v,
              ]),
            )
            const { id } = await api(path, data)
            if (readable) list((old) => [{ id, data }, ...(old ?? [])].slice(0, 200))
            edit(false)
          })}
        >
          {Object.entries(fields).map(([k, t]) => (
            <label key={k}>
              {title(k)}
              {t === "boolean" ? (
                <select name={k}>
                  <option value="false">No</option>
                  <option value="true">Yes</option>
                </select>
              ) : (
                <input
                  name={k}
                  required
                  type={t === "number" ? "number" : "text"}
                  step={t === "number" ? "any" : undefined}
                />
              )}
            </label>
          ))}
          <div className="v-actions">
            <button className="v-primary" disabled={busy}>
              {action}
            </button>
            <button
              className="v-text"
              type="button"
              disabled={busy}
              onClick={() => {
                edit(false)
                fail("")
              }}
            >
              Cancel
            </button>
          </div>
          {error && (
            <span role="alert" className="v-error">
              {error}
            </span>
          )}
        </form>
      )}
      {readable && (
        <div className="v-table" aria-label={title(service)} role="region">
          <div
            className="v-grid"
            style={{ gridTemplateColumns: "repeat(" + columns.length + ", minmax(110px,1fr)) 24px" }}
          >
            {columns.map((k) => (
              <strong key={k}>{title(k)}</strong>
            ))}
            <span />
            {!rows?.length && (
              <div className="v-empty" role="status">
                {problem ||
                  (!rows
                    ? "Loading records"
                    : service === "orders"
                      ? "No orders yet"
                      : "No records yet")}
              </div>
            )}
            {rows?.map((r) => (
              <React.Fragment key={r.id}>
                <button
                  className="v-row"
                  aria-expanded={detail === r.id}
                  onClick={() => open(detail === r.id ? "" : r.id)}
                >
                  {columns.map((k) => (
                    <span key={k}>{String(r.data[k] ?? "")}</span>
                  ))}
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="m5 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                </button>
                {detail === r.id && (
                  <div className="v-detail">
                    Record ID <code>{r.id}</code>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
function Membership({ me, tenant }: { me: Account; tenant: string }) {
  const { submit, error, busy } = useAction()
  const [saved, save] = useState("")
  return (
    <section>
      <h1>Membership</h1>
      <form
        className="v-member"
        onSubmit={submit(async (v) => {
          save("")
          await api("members/" + (tenant || v.tenant), { email: v.email, roles: [v.role] })
          save("Role updated for " + v.email)
        })}
      >
        {!tenant && (
          <label>
            Organization
            <input name="tenant" required pattern="[a-z][a-z0-9\-]*" />
          </label>
        )}
        <label>
          Account email
          <input name="email" type="email" required />
        </label>
        <label>
          Role
          <select name="role" required defaultValue="">
            <option value="" disabled>
              Choose a role
            </option>
            {me.roles.map((r) => (
              <option key={r} value={r}>
                {title(r)}
              </option>
            ))}
          </select>
        </label>
        <span>Replaces existing roles in this organization.</span>
        <button disabled={busy} className="v-primary">
          Set role
        </button>
        <div role="status" className={error ? "v-error" : ""}>
          {error || saved}
        </div>
      </form>
    </section>
  )
}
function Dashboard({
  name,
  me,
  currentApp,
  screens,
  onExit,
}: {
  name: string
  me: Account
  currentApp?: string
  screens: Screens
  onExit: () => void
}) {
  const current = new URL(location.href).searchParams
  const requested = currentApp || current.get("app")
  const choices = me.apps.filter((a) => !requested || a.name === requested)
  const dest = current.has("tenant")
    ? choices.find((a) => a.tenant === current.get("tenant"))
    : choices.length === 1
      ? choices[0]
      : undefined
  const tenant = dest?.tenant || ""
  const permissions = me.permissions[tenant] || []
  const manage = permissions.includes("members:manage") || me.platform.includes("organizations:manage")
  const service = dest?.links.find((s) => s === current.get("service")) ?? dest?.links[0]
  const Screen = dest && screens[dest.name]
  const member = manage && (!service || current.has("membership"))
  const { submit, busy, error } = useAction()
  return (
    <>
      <header>
        <div className="v-wrap v-bar">
          <Brand name={name} />
          <select
            aria-label="Application"
            value={dest ? destination(dest) : ""}
            onChange={(e) => location.assign(e.target.value)}
          >
            {!dest && (
              <option value="" disabled>
                Choose an app
              </option>
            )}
            {me.apps.map((a) => (
              <option key={destination(a)} value={destination(a)}>
                {appLabel(a)}
              </option>
            ))}
          </select>
          <span>{me.user.email}</span>
          <form
            onSubmit={submit(async () => {
              await api("auth/sign-out", {})
              onExit()
            })}
          >
            <button className="v-text" disabled={busy}>
              Sign out
            </button>
          </form>
        </div>
      </header>
      <div className="v-wrap v-page">
        {error && (
          <div role="alert" className="v-error">
            {error}
          </div>
        )}
        {!dest ? (
          <>
            <h1>Applications</h1>
            {me.apps.length ? (
              me.apps.map((a) => (
                <a className="v-link" key={destination(a)} href={destination(a)}>
                  {appLabel(a)}
                </a>
              ))
            ) : (
              <p>No applications assigned.</p>
            )}
          </>
        ) : (
          <>
            {dest.links.length + Number(manage) > 1 && (
              <nav>
                {dest.links.map((s) => (
                  <a
                    key={s}
                    href={destination(dest) + "&service=" + s}
                    aria-current={!member && s === service ? "page" : undefined}
                  >
                    {title(s)}
                  </a>
                ))}
                {manage && (
                  <a
                    href={destination(dest) + "&membership=1"}
                    aria-current={member ? "page" : undefined}
                  >
                    Membership
                  </a>
                )}
              </nav>
            )}
            {Screen && <Screen tenant={tenant} />}
            {member ? (
              <Membership tenant={tenant} me={me} />
            ) : service ? (
              <Records
                service={service}
                path={"data/" + tenant + "/" + service}
                fields={me.services[service].fields}
                permissions={permissions}
              />
            ) : (
              <h1>{title(dest.name)}</h1>
            )}
          </>
        )}
      </div>
    </>
  )
}
export function Workspace({
  name,
  screens,
  currentApp,
}: {
  name: string
  screens: Screens
  currentApp?: string
}) {
  const [me, set] = useState<Account | null>(),
    [problem, report] = useState("")
  async function load() {
    const account = await api("me")
    set(account)
    report("")
  }
  useEffect(() => {
    load().catch(() => {
      set(null)
      report("Could not check your session. Try signing in.")
    })
  }, [])
  return (
    <div className="vern">
      <style>{styles}</style>
      {me ? (
        <Dashboard
          name={name}
          me={me}
          currentApp={currentApp}
          screens={screens}
          onExit={() => set(null)}
        />
      ) : (
        <Auth name={name} ready={me !== undefined} problem={problem} onLogin={load} />
      )}
    </div>
  )
}
export function mount(element: HTMLElement, name: string, screens: Screens = {}) {
  const root = createRootRoute()
  const index = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <Workspace name={name} screens={screens} />,
  })
  createRoot(element).render(
    <RouterProvider router={createRouter({ routeTree: root.addChildren([index]) })} />,
  )
}
