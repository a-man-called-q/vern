import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, Sheet } from "@vernjs/ui"

const meta = {
  title: "Components/Overlays/Sheet",
  component: Sheet,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Keep the list mounted while a side panel is open. Escape returns focus to the trigger.",
      },
    },
  },
} satisfies Meta<typeof Sheet>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: function Example() {
    const [open, set] = useState(false)
    return (
      <>
        <Button onClick={() => set(true)}>View order</Button>
        {open && (
          <Sheet title="Order details" onClose={() => set(false)}>
            Delivery to Central
          </Sheet>
        )}
      </>
    )
  },
}
