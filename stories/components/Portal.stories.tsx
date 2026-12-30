import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Card, Portal, Text } from "@vernjs/ui"

const meta = {
  title: "Components/Overlays/Portal",
  component: Portal,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: { component: "Render outside the local layout while retaining the Vern theme." },
    },
  },
} satisfies Meta<typeof Portal>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Card>
      Inside the card
      <Portal>
        <Text>Outside the card</Text>
      </Portal>
    </Card>
  ),
}
