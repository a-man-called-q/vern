import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Stack, Text } from "@vernjs/ui"

const meta = {
  title: "Components/Layout/Stack",
  component: Stack,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Arrange content vertically with consistent spacing." } },
  },
} satisfies Meta<typeof Stack>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Stack>
      <Text>Shipping</Text>
      <Text>Billing</Text>
    </Stack>
  ),
}
