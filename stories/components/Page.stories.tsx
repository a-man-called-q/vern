import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Page, PageHeader, Text } from "@vernjs/ui"

const meta = {
  title: "Components/Layout/Page",
  component: Page,
  tags: ["autodocs"],
  parameters: { docs: { description: { component: "Place page content inside the workspace." } } },
} satisfies Meta<typeof Page>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: () => (
    <Page>
      <PageHeader title="Orders" />
      <Text>Choose an order to view details.</Text>
    </Page>
  ),
}
