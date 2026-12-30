import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, Tag } from "@vernjs/ui"

const meta = {
  title: "Components/Data/Tag",
  component: Tag,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Label a record or expose a removable filter." } } },
  args: { label: "Central" },
} satisfies Meta<typeof Tag>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Removable: Story = {
  render: function Example() {
    const [active, set] = useState(true)
    return active ? (
      <Tag label="Central" onRemove={() => set(false)} />
    ) : (
      <Button onClick={() => set(true)}>Add filter</Button>
    )
  },
}
