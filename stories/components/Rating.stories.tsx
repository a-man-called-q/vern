import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Rating } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/Rating",
  component: Rating,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Choose a score with the arrow keys. Each option is a native radio button.",
      },
    },
  },
  args: { label: "Delivery experience" },
} satisfies Meta<typeof Rating>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Preselected: Story = { args: { defaultValue: 4 } }
