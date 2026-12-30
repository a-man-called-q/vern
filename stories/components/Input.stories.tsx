import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { FormField, Input } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/Input",
  component: Input,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Use a visible label for supplier. Pass name to include the value in form submissions.",
      },
    },
  },
  args: { disabled: false, placeholder: "Company name" },
  render: (args) => (
    <FormField label="Supplier">
      <Input {...args} />
    </FormField>
  ),
} satisfies Meta<typeof Input>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
