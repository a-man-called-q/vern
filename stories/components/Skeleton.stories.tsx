import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Skeleton } from "@vernjs/ui"

const meta = {
  title: "Components/Feedback/Skeleton",
  component: Skeleton,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Reserve space while loading a text block." } } },
  args: { lines: 3, label: "Loading description" },
} satisfies Meta<typeof Skeleton>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const SingleLine: Story = { args: { lines: 1 } }
