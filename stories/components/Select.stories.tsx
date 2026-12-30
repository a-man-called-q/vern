import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { FormField, Select } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/Select",
  component: Select,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Use the native picker for a short set of choices." } },
  },
} satisfies Meta<typeof Select>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <FormField label="Region">
      <Select>
        <option>East</option>
        <option>West</option>
      </Select>
    </FormField>
  ),
}
export const Grouped: Story = {
  render: () => (
    <FormField label="Warehouse">
      <Select>
        <optgroup label="East">
          <option>Central</option>
          <option disabled>Harbor</option>
        </optgroup>
      </Select>
    </FormField>
  ),
}
