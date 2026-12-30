import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Brand } from "@vernjs/ui"

const meta = {
  title: "Components/Content/Brand",
  component: Brand,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: { component: "Use a short workspace name and optional theme-specific logos." },
    },
  },
  args: { name: "Vern" },
} satisfies Meta<typeof Brand>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
