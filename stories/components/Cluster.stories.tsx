import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Cluster, Tag } from "@vernjs/ui"

const meta = {
  title: "Components/Layout/Cluster",
  component: Cluster,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: { component: "Wrap related controls onto another line when space runs out." },
    },
  },
} satisfies Meta<typeof Cluster>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Cluster>
      <Tag label="Central" />
      <Tag label="West" />
      <Tag label="East" />
    </Cluster>
  ),
}
