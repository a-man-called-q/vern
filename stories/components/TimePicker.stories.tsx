import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { FormField, TimePicker } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/TimePicker",
  component: TimePicker,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Use a visible label for arrival time. Pass name to include the value in form submissions.",
      },
    },
  },
  args: { disabled: false, step: 900 },
  render: (args) => (
    <FormField label="Arrival time">
      <TimePicker {...args} />
    </FormField>
  ),
} satisfies Meta<typeof TimePicker>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
