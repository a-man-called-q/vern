import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Divider, Stack } from "@vernjs/ui"

const meta = {
  title: "Components/Layout/Divider",
  component: Divider,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Separate adjacent sections." } } },
} satisfies Meta<typeof Divider>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Stack>
      Shipping
      <Divider />
      Billing
    </Stack>
  ),
}
