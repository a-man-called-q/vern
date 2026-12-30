import React from "react"
import type { Preview } from "@storybook/react-vite"
import { VernUI, ThemeToggle } from "@vernjs/ui"
import "@vernjs/ui/styles.css"

const preview: Preview = {
  parameters: {
    layout: "fullscreen",
    options: {
      storySort: {
        order: ["Overview", "Foundations", "Components", "Forms", "Workspace"],
        method: "alphabetical",
      },
    },
  },
  decorators: [
    (Story, context) => {
      const docs = context.viewMode === "docs"
      const framed = !context.parameters.fullPage && !["Workspace", "Forms"].includes(context.title)
      return (
        <VernUI style={docs ? { minHeight: 0 } : undefined}>
          {framed ? (
            <div style={{ maxWidth: 760, margin: "auto", padding: "16px clamp(16px,4vw,32px) 32px" }}>
              {!docs && (
                <div className="v-heading">
                  <h1>{context.title.split("/").at(-1)}</h1>
                  {context.component !== ThemeToggle && <ThemeToggle />}
                </div>
              )}
              <Story />
            </div>
          ) : (
            <Story />
          )}
        </VernUI>
      )
    },
  ],
}
export default preview
