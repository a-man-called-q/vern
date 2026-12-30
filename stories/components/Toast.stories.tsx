import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, Toast } from "@vernjs/ui"

const meta = {
  title: "Components/Feedback/Toast",
  component: Toast,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Use for transient confirmations. Close the toast manually or wait for it to expire.",
      },
    },
  },
} satisfies Meta<typeof Toast>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: function Example() {
    const [open, set] = useState(false)
    return (
      <>
        <Button onClick={() => set(true)}>Save draft</Button>
        <Toast open={open} onOpenChange={set}>
          Draft saved
        </Toast>
      </>
    )
  },
}
