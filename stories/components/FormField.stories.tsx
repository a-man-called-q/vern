import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { FormField, Input } from "@vernjs/ui"

const meta = {
  title: "Components/Forms/FormField",
  component: FormField,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Group a single control with its label and hint. An error replaces the hint.",
      },
    },
  },
} satisfies Meta<typeof FormField>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <FormField label="SKU" hint="Use the identifier on the package.">
      <Input />
    </FormField>
  ),
}
export const Error: Story = {
  render: () => (
    <FormField label="SKU" error="Enter a product code.">
      <Input aria-invalid />
    </FormField>
  ),
}
