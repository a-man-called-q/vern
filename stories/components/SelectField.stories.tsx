import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { SelectField } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/SelectField",
  component: SelectField,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Choose one option by keyboard or pointer. Use a label and value pair for stable IDs.",
      },
    },
  },
  args: { label: "Warehouse", name: "warehouse", options: ["Central", "East", "West"] },
} satisfies Meta<typeof SelectField>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Preselected: Story = { args: { defaultValue: "East" } }
export const Invalid: Story = { args: { required: true, error: "Choose a warehouse." } }
export const Disabled: Story = { args: { disabled: true } }
