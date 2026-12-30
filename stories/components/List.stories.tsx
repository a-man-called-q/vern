import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { List, Persona } from "@vernjs/ui"

const meta = {
  title: "Components/Data/List",
  component: List,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Display an unordered collection separated by dividers." } },
  },
} satisfies Meta<typeof List>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <List>
      <Persona name="Rani Putri" />
      <Persona name="Ayu Sari" />
    </List>
  ),
}
export const Plain: Story = { render: () => <List>{["Central", "East", "West"]}</List> }
