import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { FormField, Textarea } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/Textarea",
  component: Textarea,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Use a visible label for delivery notes. Pass name to include the value in form submissions.",
      },
    },
  },
  args: { disabled: false, rows: 4, placeholder: "Add delivery instructions" },
  render: (args) => (
    <FormField label="Delivery notes">
      <Textarea {...args} />
    </FormField>
  ),
} satisfies Meta<typeof Textarea>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
