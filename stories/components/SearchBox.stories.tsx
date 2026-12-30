import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { FormField, SearchBox } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/SearchBox",
  component: SearchBox,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Use a visible label for search orders. Pass name to include the value in form submissions.",
      },
    },
  },
  args: { disabled: false, placeholder: "Search orders" },
  render: (args) => (
    <FormField label="Search orders">
      <SearchBox {...args} />
    </FormField>
  ),
} satisfies Meta<typeof SearchBox>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Disabled: Story = { args: { disabled: true } }
