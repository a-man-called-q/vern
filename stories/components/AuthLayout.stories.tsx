import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { AuthLayout, Button, FormField, Input } from "@vernjs/ui"

const meta = {
  title: "Components/Layout/AuthLayout",
  component: AuthLayout,
  tags: ["autodocs"],
  parameters: {
    fullPage: true,
    docs: { description: { component: "Frame a single authentication task with workspace branding." } },
  },
} satisfies Meta<typeof AuthLayout>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <AuthLayout brand={{ name: "Vern" }}>
      <form onSubmit={(e) => e.preventDefault()}>
        <FormField label="Email">
          <Input type="email" required />
        </FormField>
        <Button>Send sign-in link</Button>
      </form>
    </AuthLayout>
  ),
}
