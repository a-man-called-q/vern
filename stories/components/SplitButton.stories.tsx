import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Cluster, SplitButton, Stack } from "@vernjs/ui"

const meta = {
  title: "Components/Actions/SplitButton",
  component: SplitButton,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Choose an export format. Use the arrow keys to move between commands and Escape to close.",
      },
    },
  },
} satisfies Meta<typeof SplitButton>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: function Example() {
    const [format, set] = useState("")
    return (
      <Stack>
        <Cluster>
          <SplitButton
            label="Export CSV"
            onClick={() => set("CSV")}
            items={["JSON", "PDF"].map((label) => ({
              label,
              onSelect: () => set(label),
              disabled: false,
            }))}
          />
        </Cluster>
        <output>Selected format {format}</output>
      </Stack>
    )
  },
}
export const UnavailableAction: Story = {
  render: function Example() {
    const [format, set] = useState("")
    return (
      <Stack>
        <Cluster>
          <SplitButton
            label="Export CSV"
            onClick={() => set("CSV")}
            items={["JSON", "PDF"].map((label) => ({
              label,
              onSelect: () => set(label),
              disabled: label === "PDF",
            }))}
          />
        </Cluster>
        <output>Selected format {format}</output>
      </Stack>
    )
  },
}
