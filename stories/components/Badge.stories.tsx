import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Badge } from "@vernjs/ui"

const meta = {
  title: "Components/Feedback/Badge",
  component: Badge,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Flag an exception that needs attention." } } },
  args: { children: "Past due" },
} satisfies Meta<typeof Badge>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
