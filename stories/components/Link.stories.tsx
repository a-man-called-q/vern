import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Link } from "@vernjs/ui"

const meta = {
  title: "Components/Content/Link",
  component: Link,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Use a link for navigation. Describe the destination." } },
  },
  args: { href: "#orders", children: "View orders" },
} satisfies Meta<typeof Link>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
