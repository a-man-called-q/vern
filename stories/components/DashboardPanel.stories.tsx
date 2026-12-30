import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { DashboardPanel, List } from "@vernjs/ui"

const meta = {
  title: "Components/Layout/DashboardPanel",
  component: DashboardPanel,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Use a named section for related dashboard content." } },
  },
} satisfies Meta<typeof DashboardPanel>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <DashboardPanel title="Warehouses">
      <List>{["Central", "West"]}</List>
    </DashboardPanel>
  ),
}
