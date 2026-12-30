import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Text } from "@vernjs/ui"

const meta = {
  title: "Components/Content/Text",
  component: Text,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Use muted text for supporting details." } } },
  args: { children: "Purchase order", tone: "default" },
} satisfies Meta<typeof Text>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Strong: Story = { args: { tone: "strong" } }
export const Muted: Story = { args: { tone: "muted" } }
