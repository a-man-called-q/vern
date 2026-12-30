import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, Plus } from "@vernjs/ui"

const meta = {
  title: "Components/Actions/Button",
  component: Button,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: { component: "Use a verb and a short object. Keep one primary action per form." },
    },
  },
  args: { children: "Save changes", variant: "default", disabled: false },
  argTypes: { variant: { control: "select", options: ["default", "outline", "ghost", "destructive"] } },
} satisfies Meta<typeof Button>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Outline: Story = { args: { variant: "outline" } }
export const Ghost: Story = { args: { variant: "ghost" } }
export const Destructive: Story = { args: { variant: "destructive", children: "Delete draft" } }
export const Disabled: Story = { args: { disabled: true } }
export const WithIcon: Story = {
  render: () => (
    <Button>
      <Plus />
      Add item
    </Button>
  ),
}
