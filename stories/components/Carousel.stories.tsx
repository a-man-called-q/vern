import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Card, CardHeader, Carousel } from "@vernjs/ui"

const meta = {
  title: "Components/Navigation/Carousel",
  component: Carousel,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Move between slides manually. The current slide is announced politely.",
      },
    },
  },
} satisfies Meta<typeof Carousel>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Carousel
      label="Order steps"
      slides={["Choose a supplier", "Add items", "Review the order"].map((title) => (
        <Card key={title}>
          <CardHeader title={title} />
        </Card>
      ))}
    />
  ),
}
