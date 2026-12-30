import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { FormField, NumberInput } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/NumberInput",
  component: NumberInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Use a visible label for quantity. Pass name to include the value in form submissions.",
      },
    },
  },
  args: { disabled: false, min: 1, step: 1, defaultValue: 1 },
  render: (args) => (
    <FormField label="Quantity">
      <NumberInput {...args} />
    </FormField>
  ),
} satisfies Meta<typeof NumberInput>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
