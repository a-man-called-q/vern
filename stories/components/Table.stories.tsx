import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Table } from "@vernjs/ui"

const meta = {
  title: "Components/Data/Table",
  component: Table,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Use a semantic table for a small static data set." } },
  },
  args: {
    label: "Inventory",
    columns: ["Item", "Warehouse"],
    rows: [
      ["Cable", "West"],
      ["Adapter", "Central"],
    ],
  },
} satisfies Meta<typeof Table>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const LongValues: Story = {
  args: { rows: [["USB-C-ADAPTER-EXTENDED", "Central receiving desk"]] },
}
