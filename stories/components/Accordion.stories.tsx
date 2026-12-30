import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Accordion } from "@vernjs/ui"

const meta = {
  title: "Components/Navigation/Accordion",
  component: Accordion,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Reveal details one section at a time." } } },
  args: {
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
} satisfies Meta<typeof Accordion>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const SecondPanel: Story = { args: { defaultValue: "returns" } }
