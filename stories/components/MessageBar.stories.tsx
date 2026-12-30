import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, MessageBar } from "@vernjs/ui"

const meta = {
  title: "Components/Feedback/MessageBar",
  component: MessageBar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: { component: "Use urgent messages only when immediate attention is required." },
    },
  },
  args: { children: "Changes take effect after sign-in.", urgent: false },
} satisfies Meta<typeof MessageBar>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Urgent: Story = { args: { urgent: true, children: "Upload failed. Check the file type." } }
export const Dismissible: Story = {
  render: function Example() {
    const [show, set] = useState(true)
    return show ? (
      <MessageBar onDismiss={() => set(false)}>A draft is available.</MessageBar>
    ) : (
      <Button onClick={() => set(true)}>Show message</Button>
    )
  },
}
