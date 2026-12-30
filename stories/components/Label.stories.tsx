import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Input, Label, Stack } from "@vernjs/ui"

const meta = {
  title: "Components/Forms/Label",
  component: Label,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Associate the label with the input using htmlFor." } },
  },
} satisfies Meta<typeof Label>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Stack>
      <Label htmlFor="supplier">Supplier</Label>
      <Input id="supplier" />
    </Stack>
  ),
}
