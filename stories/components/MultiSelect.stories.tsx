import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { MultiSelect } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/MultiSelect",
  component: MultiSelect,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Each checked value submits under the same field name." } },
  },
  args: { label: "Warehouse", name: "warehouse", options: ["Central", "East", "West"] },
} satisfies Meta<typeof MultiSelect>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Preselected: Story = { args: { defaultValue: ["East", "West"] } }
