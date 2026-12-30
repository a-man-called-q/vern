import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { AppShell, Brand, SelectField, Persona, NavItem, NavigationGroup, Page } from "@vernjs/ui"

const meta = {
  title: "Components/Navigation/AppShell",
  component: AppShell,
  tags: ["autodocs"],
  parameters: {
    fullPage: true,
    docs: {
      description: {
        component: "Use inside the workspace shell. Select an item to change the current section.",
      },
    },
  },
} satisfies Meta<typeof AppShell>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: function Example() {
    const [tab, set] = useState("Stock")
    return (
      <AppShell
        brand={<Brand name="Vern" />}
        section={tab}
        tools={
          <SelectField label="Organization" hideLabel options={["Acme", "Beta"]} defaultValue="Acme" />
        }
        profile={<Persona name="Ayu Sari" description="Buyer" />}
        nav={
          <NavigationGroup label="Operations">
            {["Stock", "Orders"].map((label) => (
              <NavItem key={label} label={label} active={tab === label} onClick={() => set(label)} />
            ))}
          </NavigationGroup>
        }
      >
        <Page>
          <h1>{tab}</h1>
        </Page>
      </AppShell>
    )
  },
}
