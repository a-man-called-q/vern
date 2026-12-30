import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Tag, TagGroup } from "@vernjs/ui"

const meta = {
  title: "Components/Data/TagGroup",
  component: TagGroup,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Give related tags a shared accessible name." } } },
} satisfies Meta<typeof TagGroup>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: function Example() {
    const [tags, set] = useState(["Central", "West", "East"])
    return (
      <TagGroup label="Warehouses">
        {tags.map((label) => (
          <Tag key={label} label={label} onRemove={() => set(tags.filter((t) => t !== label))} />
        ))}
      </TagGroup>
    )
  },
}
