import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, ToggleButton, Toolbar } from "@vernjs/ui"

const meta = {
  title: "Components/Actions/Toolbar",
  component: Toolbar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: { component: "Group related actions. Use Left and Right to move between buttons." },
    },
  },
} satisfies Meta<typeof Toolbar>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Toolbar label="Formatting">
      <ToggleButton>Bold</ToggleButton>
      <ToggleButton>Italic</ToggleButton>
      <ToggleButton>Underline</ToggleButton>
    </Toolbar>
  ),
}
export const WithDisabled: Story = {
  render: () => (
    <Toolbar label="History">
      <Button variant="outline">Undo</Button>
      <Button disabled variant="outline">
        Redo
      </Button>
    </Toolbar>
  ),
}
