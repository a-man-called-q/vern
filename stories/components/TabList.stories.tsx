import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { TabList } from "@vernjs/ui"

const meta = {
  title: "Components/Navigation/TabList",
  component: TabList,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Switch views with the arrow keys. Each tab has a unique value and its own panel.",
      },
    },
  },
  args: {
    label: "Order information",
    items: [
      {
        label: "Shipping",
        value: "shipping",
        content: "Select a warehouse before scheduling delivery.",
      },
      { label: "Returns", value: "returns", content: "Include the order number with the return." },
      { label: "Insurance", value: "insurance", content: "", disabled: true },
    ],
  },
} satisfies Meta<typeof TabList>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const SecondPanel: Story = { args: { defaultValue: "returns" } }
