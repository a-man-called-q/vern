import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Checkbox } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/Checkbox",
  component: Checkbox,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: { component: "Wrap the control in a label to make the entire option clickable." },
    },
  },
  args: { disabled: false },
  render: (args) => (
    <label style={{ display: "flex", alignItems: "center" }}>
      <Checkbox {...args} />
      Email notifications
    </label>
  ),
} satisfies Meta<typeof Checkbox>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Checked: Story = { args: { defaultChecked: true } }
export const Disabled: Story = { args: { disabled: true } }
