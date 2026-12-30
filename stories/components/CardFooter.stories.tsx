import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { CardFooter, Link } from "@vernjs/ui"

const meta = {
  title: "Components/Layout/CardFooter",
  component: CardFooter,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Keep related actions at the bottom of the card." } },
  },
} satisfies Meta<typeof CardFooter>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <CardFooter>
      <Link href="#history">View order history</Link>
    </CardFooter>
  ),
}
