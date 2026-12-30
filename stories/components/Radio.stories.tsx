import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Radio } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/Radio",
  component: Radio,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: { component: "Wrap the control in a label to make the entire option clickable." },
    },
  },
  args: { disabled: false },
  render: (args) => (
    <label style={{ display: "flex", alignItems: "center" }}>
      <Radio {...args} />
      Standard shipping
    </label>
  ),
} satisfies Meta<typeof Radio>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Checked: Story = { args: { defaultChecked: true } }
export const Disabled: Story = { args: { disabled: true } }
