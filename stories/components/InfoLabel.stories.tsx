import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { InfoLabel, Input, Stack } from "@vernjs/ui"

const meta = {
  title: "Components/Overlays/InfoLabel",
  component: InfoLabel,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Show optional context on demand. Give the input its own accessible name.",
      },
    },
  },
} satisfies Meta<typeof InfoLabel>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Stack>
      <InfoLabel label="Tax ID">Use the identifier on the invoice.</InfoLabel>
      <Input aria-label="Tax ID" />
    </Stack>
  ),
}
