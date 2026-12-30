import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, Plus, Tooltip } from "@vernjs/ui"

const meta = {
  title: "Components/Overlays/Tooltip",
  component: Tooltip,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Focus or hover the button. Put essential information in a visible label.",
      },
    },
  },
} satisfies Meta<typeof Tooltip>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Tooltip label="Create a purchase order">
      <Button aria-label="New order">
        <Plus />
      </Button>
    </Tooltip>
  ),
}
