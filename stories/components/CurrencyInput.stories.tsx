import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { CurrencyInput, FormField } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/CurrencyInput",
  component: CurrencyInput,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Use a visible label for unit price. Pass name to include the value in form submissions.",
      },
    },
  },
  args: { disabled: false, currency: "IDR", min: 0 },
  render: (args) => (
    <FormField label="Unit price">
      <CurrencyInput {...args} />
    </FormField>
  ),
} satisfies Meta<typeof CurrencyInput>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
export const Dollars: Story = { args: { currency: "USD", defaultValue: 12.5 } }
