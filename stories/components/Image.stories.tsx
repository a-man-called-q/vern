import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { Image } from "@vernjs/ui"

const meta = {
  title: "Components/Content/Image",
  component: Image,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Supply dimensions to reserve space and alt text for meaningful images.",
      },
    },
  },
  args: {
    width: 320,
    height: 160,
    alt: "Package on a conveyor",
    src:
      "data:image/svg+xml," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160"><rect width="320" height="160" fill="#e4e4e7"/><path fill="#71717a" d="M120 45h80v70h-80z"/><path fill="#fafafa" d="M154 45h12v26h-12z"/><path stroke="#27272a" stroke-width="5" d="M40 118h240"/></svg>',
      ),
  },
} satisfies Meta<typeof Image>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
