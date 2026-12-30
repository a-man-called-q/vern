import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { AppShell, Brand, NavItem, NavigationGroup, Page } from "@vernjs/ui"

const meta = {
  title: "Components/Navigation/NavigationGroup",
  component: NavigationGroup,
  tags: ["autodocs"],
  parameters: {
    fullPage: true,
    docs: {
      description: {
        component: "Group related destinations under distinct labels in the sidebar.",
      },
    },
  },
} satisfies Meta<typeof NavigationGroup>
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
          <>
            {" "}
            <NavigationGroup label="Operations">
              {["Stock", "Orders"].map((label) => (
                <NavItem key={label} label={label} active={tab === label} onClick={() => set(label)} />
              ))}
            </NavigationGroup>
            <NavigationGroup label="Administration">
              {["Access", "Audit"].map((label) => (
                <NavItem key={label} label={label} active={tab === label} onClick={() => set(label)} />
              ))}
            </NavigationGroup>
          </>
        }
      >
        <Page>
          <h1>{tab}</h1>
        </Page>
      </AppShell>
    )
  },
}
