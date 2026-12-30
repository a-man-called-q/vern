import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Spinner } from "@vernjs/ui"

const meta = {
  title: "Components/Feedback/Spinner",
  component: Spinner,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Name the operation in progress. Motion follows the system preference.",
      },
    },
  },
  args: { label: "Loading orders" },
} satisfies Meta<typeof Spinner>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
