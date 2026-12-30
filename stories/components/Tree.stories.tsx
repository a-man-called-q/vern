import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Tree } from "@vernjs/ui"

const meta = {
  title: "Components/Navigation/Tree",
  component: Tree,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Use nested disclosures for folders. Press Space on a folder to expand it.",
      },
    },
  },
  args: {
    items: [
      {
        label: "Purchasing",
        children: [
          { label: "Orders", href: "#orders" },
          { label: "Invoices", children: [{ label: "Drafts", href: "#drafts" }] },
        ],
      },
      { label: "Inventory", href: "#inventory" },
    ],
  },
} satisfies Meta<typeof Tree>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const EmptyFolder: Story = { args: { items: [{ label: "Archive", children: [] }] } }
