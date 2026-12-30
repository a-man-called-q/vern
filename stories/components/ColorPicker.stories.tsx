import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { ColorPicker, FormField, Stack } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/ColorPicker",
  component: ColorPicker,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Use a visible label for brand color. Pass name to include the value in form submissions.",
      },
    },
  },
  args: { disabled: false, defaultValue: "#16498a" },
  render: (args) => (
    <FormField label="Brand color">
      <ColorPicker {...args} />
    </FormField>
  ),
} satisfies Meta<typeof ColorPicker>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
export const LiveValue: Story = {
  render: function Example() {
    const [value, set] = useState("#16498a")
    return (
      <Stack>
        <ColorPicker aria-label="Brand color" value={value} onChange={(e) => set(e.target.value)} />
        <output>{value}</output>
      </Stack>
    )
  },
}
