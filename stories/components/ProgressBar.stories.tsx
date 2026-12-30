import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { ProgressBar } from "@vernjs/ui"

const meta = {
  title: "Components/Feedback/ProgressBar",
  component: ProgressBar,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Omit the value when progress cannot be measured." } },
  },
  args: { label: "Files processed", max: 3, value: 1 },
} satisfies Meta<typeof ProgressBar>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Indeterminate: Story = { render: () => <ProgressBar label="Preparing files" /> }
