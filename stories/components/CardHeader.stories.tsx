import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { CardHeader, Link } from "@vernjs/ui"

const meta = {
  title: "Components/Layout/CardHeader",
  component: CardHeader,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Place the title and optional action above the content." } },
  },
  args: { title: "Shipping", description: "Delivery destination" },
} satisfies Meta<typeof CardHeader>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Action: Story = {
  render: () => <CardHeader title="Shipping" action={<Link href="#address">Edit address</Link>} />,
}
