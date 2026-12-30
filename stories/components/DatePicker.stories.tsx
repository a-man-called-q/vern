import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { DatePicker, FormField } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/DatePicker",
  component: DatePicker,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Use a visible label for delivery date. Pass name to include the value in form submissions.",
      },
    },
  },
  args: { disabled: false },
  render: (args) => (
    <FormField label="Delivery date">
      <DatePicker {...args} />
    </FormField>
  ),
} satisfies Meta<typeof DatePicker>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
