import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, FormActions, FormField, Input } from "@vernjs/ui"

const meta = {
  title: "Components/Forms/FormActions",
  component: FormActions,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Put the primary action last. Set type on secondary actions inside a form.",
      },
    },
  },
} satisfies Meta<typeof FormActions>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <form onSubmit={(e) => e.preventDefault()}>
      <FormField label="Reference">
        <Input />
      </FormField>
      <FormActions>
        <Button type="reset" variant="outline">
          Reset
        </Button>
        <Button>Save draft</Button>
      </FormActions>
    </form>
  ),
}
