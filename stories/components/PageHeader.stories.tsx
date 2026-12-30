import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Button, PageHeader } from "@vernjs/ui"

const meta = {
  title: "Components/Layout/PageHeader",
  component: PageHeader,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Provide a short title and an optional action." } } },
  args: { title: "Orders" },
} satisfies Meta<typeof PageHeader>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Action: Story = {
  render: () => (
    <PageHeader title="Orders">
      <Button>Add order</Button>
    </PageHeader>
  ),
}
