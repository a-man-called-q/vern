import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { RadioGroup } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/RadioGroup",
  component: RadioGroup,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Use a radio group for mutually exclusive choices." } },
  },
  args: { label: "Warehouse", name: "warehouse", options: ["Central", "East", "West"] },
} satisfies Meta<typeof RadioGroup>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Preselected: Story = { args: { defaultValue: "East" } }
export const Disabled: Story = { args: { disabled: true } }
