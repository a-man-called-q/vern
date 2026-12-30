import React, { useState } from "react"
import {
  AppShell,
  AuthLayout,
  Brand,
  Button,
  DashboardGrid,
  DashboardPanel,
  DataTable,
  FormActions,
  FormField,
  Input,
  NavigationGroup,
  NavItem,
  PasswordInput,
  SelectField,
  Sheet,
} from "@vernjs/ui"
export default { title: "Workspace" }
function Login({ invitation = false, problem = "" }) {
  const [invite, choose] = useState(invitation)
  return (
    <AuthLayout brand={{ name: "Vern" }}>
      <h1 className={invite ? "" : "v-sr"}>{invite ? "Accept invitation" : "Sign in"}</h1>
      <form key={String(invite)} onSubmit={(e) => e.preventDefault()}>
        <FormField label={invite ? "Invitation code" : "Email"}>
          <Input required type={invite ? "text" : "email"} />
        </FormField>
        <PasswordInput required label={invite ? "New password" : "Password"} />
        <Button>{invite ? "Create account" : "Sign in"}</Button>
      </form>
      <div className="v-message v-error" role="status">
        {problem}
      </div>
      <Button variant="ghost" className="v-switch" onClick={() => choose(!invite)}>
        {invite ? "Back to sign in" : "Use an invitation code"}
      </Button>
    </AuthLayout>
  )
}
export const SignIn = () => <Login />
export const Invitation = () => <Login invitation />
export const LoginError = () => <Login problem="Check your email and password." />
type Item = { sku: string; warehouse: string }
const example = [
  { sku: "Adapter", warehouse: "Central" },
  { sku: "Cable", warehouse: "West" },
]
function Work({
  owner = false,
  initial = example,
  state = "",
}: {
  owner?: boolean
  initial?: Item[]
  state?: string
}) {
  const [items, set] = useState<Record<string, Item[]>>({ Acme: initial, Beta: [] })
  const [tab, go] = useState(owner ? "Overview" : "Stock")
  const [edit, toggle] = useState(false)
  const [org, switchOrg] = useState("Acme")
  const rows = items[org]
  return (
    <AppShell
      brand={<Brand name="Vern" />}
      section={tab}
      tools={
        <SelectField
          label="Organization"
          hideLabel
          options={["Acme", "Beta"]}
          value={org}
          onChange={switchOrg}
        />
      }
      nav={
        <NavigationGroup label="Operations">
          {(owner ? ["Overview", "Stock"] : ["Stock"]).map((name) => (
            <NavItem key={name} label={name} active={name === tab} onClick={() => go(name)} />
          ))}
        </NavigationGroup>
      }
      profile={<span>{owner ? "Owner" : "Warehouse"}</span>}
    >
      {tab === "Overview" ? (
        <DashboardGrid>
          <DashboardPanel
            title="Warehouses"
            action={
              <Button onClick={() => go("Stock")} variant="ghost">
                View stock
              </Button>
            }
          >
            {rows.length ? (
              Array.from(new Set(rows.map((r) => r.warehouse)), (w) => (
                <button key={w} className="v-link" onClick={() => go("Stock")}>
                  {w}
                  <strong>{rows.filter((r) => r.warehouse === w).length}</strong>
                </button>
              ))
            ) : (
              <p>No warehouses with stock.</p>
            )}
          </DashboardPanel>
        </DashboardGrid>
      ) : (
        <DataTable
          label="Stock"
          columns={[
            { header: "Item", accessorKey: "sku" },
            { header: "Warehouse", accessorKey: "warehouse" },
          ]}
          data={rows}
          detail={(r) => <p>{r.sku}</p>}
          empty={state || "No stock yet"}
          actions={!state && <Button onClick={() => toggle(true)}>Add item</Button>}
        />
      )}
      {edit && (
        <Sheet title="New item" onClose={() => toggle(false)}>
          <form
            className="v-edit"
            onSubmit={(e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              set({
                ...items,
                [org]: [
                  ...rows,
                  { sku: String(form.get("sku")), warehouse: String(form.get("warehouse")) },
                ],
              })
              toggle(false)
            }}
          >
            <FormField label="Item">
              <Input required name="sku" />
            </FormField>
            <SelectField label="Warehouse" name="warehouse" required options={["Central", "West"]} />
            <FormActions>
              <Button type="button" variant="outline" onClick={() => toggle(false)}>
                Cancel
              </Button>
              <Button>Add item</Button>
            </FormActions>
          </form>
        </Sheet>
      )}
    </AppShell>
  )
}
export const Overview = () => <Work owner />
export const Warehouse = () => <Work />
export const Empty = () => <Work initial={[]} />
export const Loading = () => <Work initial={[]} state="Loading stock" />
export const LoadError = () => <Work initial={[]} state="Could not load stock. Try again." />
