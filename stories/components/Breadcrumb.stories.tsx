import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Breadcrumb } from "@vernjs/ui"

const meta = {
  title: "Components/Navigation/Breadcrumb",
  component: Breadcrumb,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "The last item marks the current page." } } },
  args: {
    items: [
      { label: "Home", href: "#home" },
      { label: "Orders", href: "#orders" },
      { label: "New order", href: "#new" },
    ],
  },
} satisfies Meta<typeof Breadcrumb>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Root: Story = { args: { items: [{ label: "Orders", href: "#orders" }] } }
