import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, Link, Popover } from "@vernjs/ui"

const meta = {
  title: "Components/Overlays/Popover",
  component: Popover,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: { component: "Use a popover for supporting information that can contain links." },
    },
  },
} satisfies Meta<typeof Popover>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Popover label="Retention" trigger={<Button variant="outline">Storage policy</Button>}>
      Archived orders remain searchable. <Link href="#archive">View archive</Link>
    </Popover>
  ),
}
