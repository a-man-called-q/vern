import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { FormField, Slider, Stack } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/Slider",
  component: Slider,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Use a visible label for volume. Pass name to include the value in form submissions.",
      },
    },
  },
  args: { disabled: false, min: 0, max: 100, defaultValue: 50 },
  render: (args) => (
    <FormField label="Volume">
      <Slider {...args} />
    </FormField>
  ),
} satisfies Meta<typeof Slider>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
export const LiveValue: Story = {
  render: function Example() {
    const [value, set] = useState("50")
    return (
      <Stack>
        <Slider aria-label="Volume" value={value} onChange={(e) => set(e.target.value)} />
        <output>{value}</output>
      </Stack>
    )
  },
}
