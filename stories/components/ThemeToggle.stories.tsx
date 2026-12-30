import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { ThemeToggle } from "@vernjs/ui"

const meta = {
  title: "Components/Content/ThemeToggle",
  component: ThemeToggle,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Switch between light and dark Zinc themes. The preference persists in local storage.",
      },
    },
  },
} satisfies Meta<typeof ThemeToggle>
export default meta
type Story = StoryObj
export const Default: Story = { render: () => <ThemeToggle /> }
