import React, { useState } from "react"
import { createRoot } from "react-dom/client"
import {
  VernUI,
  AppShell,
  NavItem,
  Page,
  SelectField,
  Button,
  DataTable,
  Sheet,
  Input,
  Plus,
  Brand,
  Palette,
  PanelsTopLeft,
  Table2,
} from "@vernjs/ui"
import "@vernjs/ui/styles.css"
import "./preview.css"

const tabs = [
  ["Foundations", Palette],
  ["Components", PanelsTopLeft],
  ["Data table", Table2],
] as const
const tokens = [
  "primary",
  "primary-foreground",
  "background",
  "foreground",
  "card",
  "muted",
  "muted-foreground",
  "border",
  "input",
  "ring",
  "accent",
  "destructive",
]
const accents = { Zinc: undefined, Navy: "#172554", Plum: "#713568" }
function Playground() {
  const [tab, go] = useState<string>(tabs[0][0])
  const [accent, choose] = useState<keyof typeof accents>("Zinc")
  const [panel, show] = useState(false)
  const [name, rename] = useState("Vern UI")
  const [radius, resize] = useState("7")
  const [saved, save] = useState("")
  const reset = () => {
    rename("Vern UI")
    choose("Zinc")
    resize("7")
    save("")
  }
  const override = accents[accent]
  return (
    <VernUI
      style={{
        "--primary": override,
        "--primary-hover": override ? "color-mix(in srgb, var(--primary), white 12%)" : undefined,
        "--primary-foreground": override ? "white" : undefined,
        "--radius": radius + "px",
      }}
    >
      <AppShell
        brand={<Brand name={name} />}
        section={tab}
        nav={tabs.map(([label, icon]) => (
          <NavItem
            key={label}
            label={label}
            icon={icon}
            active={tab === label}
            onClick={() => go(label)}
          />
        ))}
        tools={
          <SelectField
            label="Brand color"
            hideLabel
            value={accent}
            onChange={(value) => choose(value as keyof typeof accents)}
            options={Object.keys(accents)}
          />
        }
      >
        <Page>
          <div className="v-heading" style={{ justifyContent: "flex-end" }}>
            <Button onClick={() => show(true)}>Customize</Button>
          </div>
          {tab === "Foundations" ? (
            <>
              <h2>Color tokens</h2>
              <div className="swatches">
                {tokens.map((token) => (
                  <div key={token}>
                    <div style={{ background: "var(--" + token + ")" }} />
                    <code>--{token}</code>
                  </div>
                ))}
              </div>
              <h2>Typography</h2>
              <div className="specimen">
                <div>
                  <h1>Purchase orders</h1>
                  <code>Page title · 26</code>
                </div>
                <div>
                  <h2>Approval policy</h2>
                  <code>Section · 18</code>
                </div>
                <div>
                  Inter Variable<code>Body · 14</code>
                </div>
              </div>
            </>
          ) : tab === "Components" ? (
            <>
              <h2>Buttons</h2>
              <div className="specimen">
                <div className="v-actions">
                  <Button onClick={() => show(true)}>
                    <Plus />
                    Edit brand
                  </Button>
                  <Button variant="outline" onClick={() => go("Data table")}>
                    View table
                  </Button>
                  <Button variant="ghost" onClick={() => go("Foundations")}>
                    View tokens
                  </Button>
                  <Button variant="destructive" onClick={reset}>
                    Reset theme
                  </Button>
                  <Button disabled>Disabled</Button>
                </div>
              </div>
              <h2>Form controls</h2>
              <form
                className="v-member"
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  save(
                    [
                      f.get("name"),
                      f.get("module"),
                      f.getAll("permission").join(", ") || "No permissions",
                    ].join(" · "),
                  )
                }}
                onChange={() => save("")}
              >
                <label>
                  Display name
                  <Input required name="name" defaultValue={name} />
                </label>
                <SelectField
                  name="module"
                  label="Module"
                  options={["Purchases", "Stock"]}
                  defaultValue="Purchases"
                />
                <fieldset>
                  <legend>Permissions</legend>
                  <label>
                    <Input type="checkbox" name="permission" value="Read" defaultChecked />
                    Read
                  </label>
                  <label>
                    <Input type="checkbox" name="permission" value="Create" />
                    Create
                  </label>
                </fieldset>
                <Button>Preview selections</Button>
                <output>{saved}</output>
              </form>
            </>
          ) : (
            <DataTable
              label="Color tokens"
              data={tokens.map((token) => ({ token: "--" + token }))}
              columns={[
                { header: "Token", accessorKey: "token" },
                {
                  header: "CSS value",
                  accessorFn: (r) => "var(" + r.token + ")",
                  cell: ({ row }) => <code>var({row.original.token})</code>,
                },
              ]}
              detail={(row) => (
                <div className="sample" style={{ background: "var(" + row.token + ")" }} />
              )}
            />
          )}
          {panel && (
            <Sheet title="Customize theme" onClose={() => show(false)}>
              <form
                className="v-edit"
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  rename(String(f.get("brand")))
                  resize(String(f.get("radius")))
                  show(false)
                }}
              >
                <label>
                  Brand name
                  <Input name="brand" required maxLength={24} defaultValue={name} />
                </label>
                <label>
                  Corner radius (px)
                  <Input name="radius" required type="number" min={2} max={16} defaultValue={radius} />
                </label>
                <Button>Apply changes</Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    reset()
                    show(false)
                  }}
                >
                  Reset theme
                </Button>
              </form>
            </Sheet>
          )}
        </Page>
      </AppShell>
    </VernUI>
  )
}
createRoot(document.getElementById("root")!).render(<Playground />)
