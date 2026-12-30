import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Card, CardFooter, CardHeader, Link, Text } from "@vernjs/ui"

const meta = {
  title: "Components/Layout/Card",
  component: Card,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Group one topic and its related actions." } } },
} satisfies Meta<typeof Card>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Card>
      <CardHeader title="Shipping" description="Delivery destination" />
      <Text>Central warehouse</Text>
      <CardFooter>
        <Link href="#address">View address</Link>
      </CardFooter>
    </Card>
  ),
}
export const Simple: Story = { render: () => <Card>Central warehouse</Card> }
