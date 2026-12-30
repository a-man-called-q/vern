import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { EmptyState } from "@vernjs/ui"

const meta = {
  title: "Components/Feedback/EmptyState",
  component: EmptyState,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Explain how to add the first record or broaden a search." } },
  },
  args: { title: "No orders yet", children: "Create an order to start tracking deliveries." },
} satisfies Meta<typeof EmptyState>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Filtered: Story = { args: { title: "No results", children: "Try another supplier name." } }
