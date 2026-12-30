import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, Dialog, Text } from "@vernjs/ui"

const meta = {
  title: "Components/Overlays/Dialog",
  component: Dialog,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Open a short modal task. Escape closes the dialog and restores focus.",
      },
    },
  },
} satisfies Meta<typeof Dialog>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Dialog title="Shipping address" trigger={<Button>View address</Button>}>
      <Text>Central warehouse, receiving desk</Text>
    </Dialog>
  ),
}
