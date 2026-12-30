import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { CounterBadge } from "@vernjs/ui"

const meta = {
  title: "Components/Feedback/CounterBadge",
  component: CounterBadge,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: { component: "Hide zero counts. Preserve the full count for screen readers." },
    },
  },
  args: { count: 2, label: "failed imports" },
} satisfies Meta<typeof CounterBadge>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Overflow: Story = { args: { count: 125 } }
