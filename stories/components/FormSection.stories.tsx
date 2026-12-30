import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { FormField, FormSection, Input } from "@vernjs/ui"

const meta = {
  title: "Components/Forms/FormSection",
  component: FormSection,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Keep related fields together. Compact mode reduces spacing." } },
  },
} satisfies Meta<typeof FormSection>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <FormSection title="Contact">
      <form>
        <FormField label="Name">
          <Input />
        </FormField>
        <FormField label="Email">
          <Input type="email" />
        </FormField>
      </form>
    </FormSection>
  ),
}
export const Compact: Story = {
  render: () => (
    <FormSection title="Contact" compact>
      <form>
        <FormField label="Name">
          <Input />
        </FormField>
        <FormField label="Email">
          <Input type="email" />
        </FormField>
      </form>
    </FormSection>
  ),
}
