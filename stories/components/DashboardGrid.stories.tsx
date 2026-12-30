import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { DashboardGrid, DashboardPanel } from "@vernjs/ui"

const meta = {
  title: "Components/Layout/DashboardGrid",
  component: DashboardGrid,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Arrange dashboard panels responsively." } } },
} satisfies Meta<typeof DashboardGrid>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <DashboardGrid>
      <DashboardPanel title="Warehouses">Central</DashboardPanel>
      <DashboardPanel title="Suppliers">No suppliers yet</DashboardPanel>
    </DashboardGrid>
  ),
}
