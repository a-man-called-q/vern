import React, { useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Pagination } from "@vernjs/ui"

const meta = {
  title: "Components/Navigation/Pagination",
  component: Pagination,
  tags: ["autodocs"],
  parameters: {
    docs: { description: { component: "Pages start at one. Disable navigation at either boundary." } },
  },
} satisfies Meta<typeof Pagination>
export default meta
type Story = StoryObj
export const Default: Story = {
  render: function Example() {
    const [page, set] = useState(1)
    return <Pagination page={page} total={5} onChange={set} />
  },
}
export const SinglePage: Story = { render: () => <Pagination page={1} total={1} onChange={() => {}} /> }
