import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Avatar } from "@vernjs/ui"

const meta = {
  title: "Components/Data/Avatar",
  component: Avatar,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Initials appear when no image URL is supplied." } },
  },
  args: { name: "Ayu Sari" },
} satisfies Meta<typeof Avatar>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const SingleName: Story = { args: { name: "Ayu" } }
