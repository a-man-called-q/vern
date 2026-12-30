import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { TagPicker } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/TagPicker",
  component: TagPicker,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Search for multiple options and remove selected tags individually. Each value submits under the same field name.",
      },
    },
  },
  args: {
    label: "Warehouses",
    name: "warehouses",
    options: ["Central", "West", "East"],
    value: ["Central"],
    onChange: () => {},
  },
  render: function Example(args) {
    const [value, set] = useState(args.value)
    return <TagPicker {...args} value={value} onChange={set} />
  },
} satisfies Meta<typeof TagPicker>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true, value: ["West", "East"] } }
