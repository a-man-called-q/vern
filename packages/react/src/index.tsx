import type { Presentation } from "@vernjs/sdk"
import { Approval, Subscriptions, TenantPage, strings, type Section } from "./modules"
import React, { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router"
import {
  Brand,
  LogOut,
  AppShell,
  Button,
  DataTable,
  PasswordInput,
  AuthLayout,
  SelectField,
  type Branding,
  Switch,
  NumberInput,
  CurrencyInput,
  DatePicker,
  FormActions,
  Sheet,
  NavigationGroup,
  Input,
  NavItem,
  Page,
  Plus,
  VernUI,
} from "@vernjs/ui"

type Account = {
  modules?: boolean
  analytics?: boolean
  user: {
    name: string
    email: string
    memberships: { tenant: string; roles: string[] }[]
    platform: string[]
  }
  apps: { name: string; tenant: string; links: string[] }[]
  services: Record<string, { fields: Record<string, string> }>
  permissions: Record<string, string[]>
  platform: string[]
  roles: string[]
}
export type WorkspaceScreenProps = {
  tenant: string
  membership: React.ReactNode
  shell: (nav: React.ReactNode, section: string, body: React.ReactNode) => React.ReactNode
}
type Screens = Record<string, React.ComponentType<WorkspaceScreenProps>>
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
  brand,
  ready,
  problem,
  onLogin,
}: {
  brand: Branding
  ready: boolean
  problem: string
  onLogin: () => Promise<void>
}) {
  const [invite, mode] = useState(false),
    [created, success] = useState(false)
  const { busy, error, fail, submit } = useAction()
  return (
    <AuthLayout brand={brand}>
      <h1 className={invite ? "" : "v-sr"}>{invite ? "Accept invitation" : "Sign in"}</h1>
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
            <Input disabled={!ready} required name="token" autoComplete="one-time-code" />
          </label>
        ) : (
          <label>
            Email
            <Input
              disabled={!ready}
              required
              type="email"
              name="email"
              autoComplete="username"
              autoCapitalize="none"
            />
          </label>
        )}
        <PasswordInput
          disabled={!ready}
          name="password"
          label={invite ? "New password" : "Password"}
          autoComplete={invite ? "new-password" : "current-password"}
          required
          minLength={invite ? 12 : undefined}
          maxLength={128}
          placeholder={invite ? "At least 12 characters" : undefined}
        />
        <Button disabled={busy || !ready}>{invite ? "Create account" : "Sign in"}</Button>
      </form>
      <div className="v-message" role="status">
        {error || problem ? (
          <span className="v-error">{error || problem}</span>
        ) : created ? (
          "Account created. Sign in with your email."
        ) : null}
      </div>
      <Button
        variant="ghost"
        className="v-switch"
        disabled={busy}
        onClick={() => {
          mode(!invite)
          fail("")
          success(false)
        }}
      >
        {invite ? "Back to sign in" : "Use an invitation code"}
      </Button>
    </AuthLayout>
  )
}
function Records({
  resource,
  service,
  path,
  fields,
  permissions,
}: {
  resource?: NonNullable<Presentation["resources"]>[string]
  service: string
  path: string
  fields: Record<string, string>
  permissions: string[]
}) {
  const [rows, list] = useState<Row[]>(),
    [problem, report] = useState(""),
    [editing, edit] = useState(false)
  const { busy, error, fail, submit } = useAction()
  const readable = permissions.includes(service + ":read")
  const meta = resource?.fields ?? {}
  const columns = Object.keys(fields).sort(
    (a, b) => (meta[a]?.order ?? Infinity) - (meta[b]?.order ?? Infinity),
  )
  const fieldTitle = (k: string) =>
    (meta[k]?.label ?? title(k)) + (meta[k]?.unit ? " (" + meta[k].unit + ")" : "")
  const plural = resource?.label ?? title(service)
  const singular = resource?.singular ?? plural.toLowerCase().replace(/s$/, "")
  const action = "Create " + singular
  const create = permissions.includes(service + ":create") ? (
    <Button onClick={() => edit(true)}>
      <Plus />
      New {singular}
    </Button>
  ) : null
  const close = () => {
    if (!busy) {
      edit(false)
      fail("")
    }
  }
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
      {editing && (
        <Sheet title={"New " + singular} onClose={close}>
          <form
            className="v-edit"
            onSubmit={submit(async (values) => {
              const data = Object.fromEntries(
                columns.map((k) => [
                  k,
                  fields[k] === "number"
                    ? Number(values[k])
                    : fields[k] === "boolean"
                      ? values[k] === "on"
                      : values[k],
                ]),
              )
              const created = await api(path, data)
              if (readable) list((old) => [{ ...created, data }, ...(old ?? [])].slice(0, 200))
              edit(false)
            })}
          >
            {columns.map((k) => {
              const control = meta[k]?.control
              return (
                <label key={k}>
                  {fieldTitle(k)}
                  {fields[k] === "boolean" ? (
                    <Switch name={k} />
                  ) : fields[k] === "number" ? (
                    control === "currency" ? (
                      <CurrencyInput name={k} currency={meta[k].currency} required />
                    ) : (
                      <NumberInput name={k} required />
                    )
                  ) : control === "date" ? (
                    <DatePicker name={k} required />
                  ) : (
                    <Input name={k} required />
                  )}
                </label>
              )
            })}
            <FormActions>
              <Button variant="outline" type="button" disabled={busy} onClick={close}>
                Cancel
              </Button>
              <Button disabled={busy}>{action}</Button>
            </FormActions>
            {error && (
              <span role="alert" className="v-error">
                {error}
              </span>
            )}
          </form>
        </Sheet>
      )}
      {!readable ? (
        create
      ) : rows?.length === 0 ? (
        <div className="v-blank">
          <h2>No {plural.toLowerCase()} yet</h2>
          {create}
        </div>
      ) : (
        <DataTable<Row>
          label={plural}
          actions={create}
          data={rows ?? []}
          getRowId={(r) => r.id}
          columns={columns.map((k) => ({
            header: fieldTitle(k),
            accessorFn: (r: Row) => r.data[k],
            cell: ({ getValue }) => {
              const value = getValue()
              if (typeof value === "boolean") return value ? "Yes" : "No"
              if (typeof value === "number" && meta[k]?.control === "currency")
                return new Intl.NumberFormat(undefined, {
                  style: "currency",
                  currency: meta[k].currency ?? "IDR",
                }).format(value)
              return String(value ?? "")
            },
          }))}
          empty={problem || (!rows ? "Loading records" : "No " + plural.toLowerCase() + " yet")}
          detail={(r) => (
            <>
              Record ID <code>{r.id}</code>
              <Approval path={path} row={r} permissions={permissions} />
            </>
          )}
        />
      )}
    </section>
  )
}
function Membership({ me, tenant }: { me: Account; tenant: string }) {
  const { submit, error, busy } = useAction()
  const [saved, save] = useState("")
  const [roles, setRoles] = useState<string[]>([])
  return (
    <section>
      <form
        className="v-member"
        onSubmit={submit(async (v) => {
          save("")
          await api("members/" + (tenant || v.tenant), { email: v.email, roles })
          save("Role updated for " + v.email)
        })}
      >
        {!tenant && (
          <label>
            Organization
            <Input name="tenant" required pattern="[a-z][a-z0-9\-]*" />
          </label>
        )}
        <label>
          Account email
          <Input name="email" type="email" required />
        </label>
        <fieldset>
          <legend>Organization roles</legend>
          {me.roles.map((r) => (
            <label key={r}>
              <Input
                type="checkbox"
                checked={roles.includes(r)}
                onChange={(e) =>
                  setRoles(e.target.checked ? [...roles, r] : roles.filter((k) => k !== r))
                }
              />
              {title(r)}
            </label>
          ))}
        </fieldset>
        <span>Replaces existing roles in this organization.</span>
        <Button disabled={busy || !roles.length}>Set roles</Button>
        <div role="status" className={error ? "v-error" : ""}>
          {error || saved}
        </div>
      </form>
    </section>
  )
}
function Dashboard({
  brand,
  presentation,
  me,
  currentApp,
  screens,
  custom,
  onExit,
}: {
  brand: Branding
  presentation: Presentation
  me: Account
  currentApp?: string
  screens: Screens
  custom?: boolean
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
  const roles = tenant
    ? (me.user.memberships.find((m) => m.tenant === tenant)?.roles ?? [])
    : me.user.platform
  const home = dest && presentation.home?.[dest.name]
  const preferred =
    home &&
    Object.entries(home).find(([role, key]) => roles.includes(role) && dest?.links.includes(key))?.[1]
  const service = dest?.links.find((s) => s === current.get("service")) ?? preferred ?? dest?.links[0]
  const resources = presentation.resources ?? {}
  const groups = new Map<string, string[]>()
  for (const link of dest?.links ?? []) {
    const group = resources[link]?.group ?? "Workspace"
    groups.set(group, [...(groups.get(group) ?? []), link])
  }
  const Screen = dest && screens[dest.name]
  const sections: Section[] = tenant
    ? ["notifications"]
    : me.platform.includes("organizations:manage")
      ? ["subscriptions"]
      : []
  if (
    tenant &&
    me.modules &&
    (permissions.includes("modules:manage") || me.platform.includes("organizations:manage"))
  )
    sections.push("modules")
  if (tenant && me.analytics) sections.push("analytics")
  if (tenant && permissions.includes("audit:view")) sections.push("audit")
  const panel = sections.find((key) => current.get("section") === key)
  const member = !panel && manage && (!service || current.has("membership"))
  const { submit, busy, error } = useAction()
  function shell(nav: React.ReactNode, section: string, body: React.ReactNode) {
    return (
      <AppShell
        brand={<Brand {...brand} />}
        nav={nav}
        section={section}
        tools={
          <SelectField
            className="v-app-picker"
            hideLabel
            label="Application"
            placeholder="Choose an app"
            value={dest ? destination(dest) : ""}
            onChange={(value) => location.assign(value)}
            options={me.apps.map((a) => ({ value: destination(a), label: appLabel(a) }))}
          />
        }
        profile={
          <>
            <span className="v-avatar">{me.user.email.slice(0, 2).toUpperCase()}</span>
            <span className="v-identity" title={me.user.email}>
              <b>{me.user.name || me.user.email.split("@")[0]}</b>
              <small>{roles.map(title).join(", ") || me.user.email}</small>
            </span>
            <form
              onSubmit={submit(async () => {
                await api("auth/sign-out", {})
                onExit()
              })}
            >
              <Button variant="ghost" aria-label="Sign out" title="Sign out" disabled={busy}>
                <LogOut />
              </Button>
            </form>
          </>
        }
      >
        {error && (
          <div role="alert" className="v-error">
            {error}
          </div>
        )}
        <Page>
          {!custom && !panel && Screen && <Screen tenant={tenant} shell={shell} membership={null} />}
          {body}
        </Page>
      </AppShell>
    )
  }
  if (!dest)
    return shell(
      <NavItem active label="Applications" href={location.pathname} />,
      "Applications",
      <>
        {me.apps.length ? (
          me.apps.map((a) => (
            <a className="v-link" key={destination(a)} href={destination(a)}>
              {appLabel(a)}
            </a>
          ))
        ) : (
          <p>No applications assigned.</p>
        )}
      </>,
    )
  if (custom && Screen)
    return (
      <React.Suspense fallback={shell(null, "Loading", <p role="status">Loading workspace</p>)}>
        <Screen
          shell={shell}
          tenant={tenant}
          membership={
            manage ? (
              <>
                <Membership me={me} tenant={tenant} />
                {!tenant ? (
                  <Subscriptions />
                ) : me.modules && permissions.includes("modules:manage") ? (
                  <TenantPage section="modules" tenant={tenant} />
                ) : null}
              </>
            ) : null
          }
        />
      </React.Suspense>
    )
  return shell(
    <>
      {Array.from(groups, ([label, links]) => (
        <NavigationGroup key={label} label={label}>
          {links.map((s) => (
            <NavItem
              key={s}
              label={resources[s]?.label ?? title(s)}
              iconKey={resources[s]?.icon ?? s}
              href={destination(dest) + "&service=" + s}
              active={!panel && !member && s === service}
            />
          ))}
        </NavigationGroup>
      ))}
      {(sections.length > 0 || manage) && (
        <NavigationGroup label="Administration">
          {sections.map((key) => (
            <NavItem
              key={key}
              label={strings()[key]}
              iconKey={key}
              href={destination(dest) + "&section=" + key}
              active={key === panel}
            />
          ))}
          {manage && (
            <NavItem label="Membership" href={destination(dest) + "&membership=1"} active={member} />
          )}
        </NavigationGroup>
      )}
    </>,
    panel
      ? strings()[panel]
      : member
        ? "Membership"
        : service
          ? (resources[service]?.label ?? title(service))
          : title(dest.name),
    <>
      {panel ? (
        panel === "subscriptions" ? (
          <Subscriptions />
        ) : (
          <TenantPage key={tenant + panel} section={panel} tenant={tenant} />
        )
      ) : member ? (
        <Membership tenant={tenant} me={me} />
      ) : service ? (
        <Records
          key={tenant + ":" + service}
          resource={resources[service]}
          service={service}
          path={"data/" + tenant + "/" + service}
          fields={me.services[service].fields}
          permissions={permissions}
        />
      ) : null}
    </>,
  )
}
export function Workspace({
  presentation = {},
  name,
  screens,
  custom,
  currentApp,
}: {
  presentation?: Presentation
  name: string
  screens: Screens
  custom?: boolean
  currentApp?: string
}) {
  const brand = presentation.branding ?? { name: name.length <= 3 ? name.toUpperCase() : title(name) }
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
    <VernUI>
      {me ? (
        <Dashboard
          brand={brand}
          presentation={presentation}
          me={me}
          currentApp={currentApp}
          custom={custom}
          screens={screens}
          onExit={() => set(null)}
        />
      ) : (
        <Auth brand={brand} ready={me !== undefined} problem={problem} onLogin={load} />
      )}
    </VernUI>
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
