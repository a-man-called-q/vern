import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { ToggleButton } from "@vernjs/ui"

const meta = {
  title: "Components/Actions/ToggleButton",
  component: ToggleButton,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Use a stable label. The pressed state communicates the current setting.",
      },
    },
  },
  args: { children: "Pin document" },
} satisfies Meta<typeof ToggleButton>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Selected: Story = { args: { defaultPressed: true } }
export const Disabled: Story = { args: { disabled: true } }
