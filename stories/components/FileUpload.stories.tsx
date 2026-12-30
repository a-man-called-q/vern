import React from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { FileUpload } from "@vernjs/ui"

const meta = {
  title: "Components/Inputs/FileUpload",
  component: FileUpload,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Choose a local file. Images have an inline preview. The application handles storage.",
      },
    },
  },
  args: { label: "Attachment", name: "attachment" },
} satisfies Meta<typeof FileUpload>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const ImageOnly: Story = { args: { accept: "image/*", label: "Profile image" } }
