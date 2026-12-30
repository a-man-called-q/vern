import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { AvatarGroup } from "@vernjs/ui"

const meta = {
  title: "Components/Data/AvatarGroup",
  component: AvatarGroup,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Limit the visible set when space is tight." } } },
  args: { people: [{ name: "Ayu Sari" }, { name: "Rani Putri" }, { name: "Rio Tan" }] },
} satisfies Meta<typeof AvatarGroup>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Overflow: Story = { args: { limit: 2 } }
