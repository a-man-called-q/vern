import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { RatingDisplay } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/RatingDisplay",
  component: RatingDisplay,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Show a read-only score out of five." } } },
  args: { value: 5 },
  argTypes: { value: { control: { type: "range", min: 0, max: 5, step: 0.1 } } },
} satisfies Meta<typeof RatingDisplay>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Fractional: Story = { args: { value: 3.5 } }
