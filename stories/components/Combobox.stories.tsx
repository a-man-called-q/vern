import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Combobox } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/Combobox",
  component: Combobox,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Type to filter labels. Press Enter to commit the highlighted option.",
      },
    },
  },
  args: { label: "Warehouse", name: "warehouse", options: ["Central", "East", "West"] },
} satisfies Meta<typeof Combobox>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Preselected: Story = { args: { defaultValue: "East" } }
export const Disabled: Story = { args: { disabled: true } }
