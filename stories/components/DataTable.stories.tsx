import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { DataTable, Text } from "@vernjs/ui"

const meta = {
  title: "Components/Data/DataTable",
  component: DataTable,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: { component: "Search, sort or open row details. Supply a stable key for each row." },
    },
  },
} satisfies Meta<typeof DataTable>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <DataTable
      columns={[
        { header: "Item", accessorKey: "item" },
        { header: "Warehouse", accessorKey: "warehouse" },
      ]}
      label="Inventory"
      data={[
        { item: "Cable", warehouse: "West" },
        { item: "Adapter", warehouse: "Central" },
      ]}
      getRowId={(r) => r.item}
      detail={(r) => (
        <Text>
          {r.item} in {r.warehouse}
        </Text>
      )}
    />
  ),
}
export const Empty: Story = {
  render: () => (
    <DataTable
      columns={[
        { header: "Item", accessorKey: "item" },
        { header: "Warehouse", accessorKey: "warehouse" },
      ]}
      label="Inventory"
      data={[]}
      empty="No inventory"
    />
  ),
}
