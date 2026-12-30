import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { CompoundButton } from "@vernjs/ui"

const meta = {
  title: "Components/Actions/CompoundButton",
  component: CompoundButton,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Add one line of context when actions need explanation." } },
  },
  args: { children: "Create workspace", description: "Start with an empty project" },
} satisfies Meta<typeof CompoundButton>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
