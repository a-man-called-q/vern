import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { PasswordInput } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/PasswordInput",
  component: PasswordInput,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "The visibility button preserves the entered value." } },
  },
  args: { label: "Password", autoComplete: "current-password" },
} satisfies Meta<typeof PasswordInput>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const NewPassword: Story = {
  args: { label: "New password", autoComplete: "new-password", minLength: 12 },
}
