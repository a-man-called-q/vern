import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Persona } from "@vernjs/ui"

const meta = {
  title: "Components/Data/Persona",
  component: Persona,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Pair an avatar with a name and optional secondary detail." } },
  },
  args: { name: "Ayu Sari", description: "Purchasing" },
} satisfies Meta<typeof Persona>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const NameOnly: Story = { args: { description: "" } }
