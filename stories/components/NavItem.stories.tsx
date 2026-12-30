import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { AppShell, Brand, NavItem, NavigationGroup, Page } from "@vernjs/ui"

const meta = {
  title: "Components/Navigation/NavItem",
  component: NavItem,
  tags: ["autodocs"],
  parameters: {
    fullPage: true,
    docs: {
      description: {
        component:
          "Use href for links and onClick to switch views in place. The active item carries aria-current.",
      },
    },
  },
} satisfies Meta<typeof NavItem>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: function Example() {
    const [tab, set] = useState("Stock")
    return (
      <AppShell
        brand={<Brand name="Vern" />}
        section={tab}
        nav={
          <NavigationGroup label="Operations">
            {["Stock", "Orders", "Audit"].map((label) => (
              <NavItem key={label} label={label} active={tab === label} onClick={() => set(label)} />
            ))}
          </NavigationGroup>
        }
      >
        <Page>
          <h1>{tab}</h1>
          <p>Selected navigation item: {tab}</p>
        </Page>
      </AppShell>
    )
  },
}
