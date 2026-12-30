import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { SwatchPicker } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/SwatchPicker",
  component: SwatchPicker,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Give each color a unique name for screen readers." } },
  },
  args: {
    label: "Accent",
    colors: { Ocean: "#155e75", Plum: "#6b2155", Forest: "#166534" },
    defaultValue: "#155e75",
  },
} satisfies Meta<typeof SwatchPicker>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
