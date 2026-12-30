import React from "react"
import { Stack, Cluster, Text } from "@vernjs/ui"
export default { title: "Foundations/Theme" }
export const Colors = () => (
  <Stack>
    {[
      "background",
      "foreground",
      "card",
      "sidebar",
      "muted",
      "muted-foreground",
      "primary",
      "primary-foreground",
      "accent",
      "border",
      "input",
      "ring",
    ].map((token) => (
      <Cluster key={token}>
        <span
          style={{
            width: 42,
            height: 32,
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            background: "var(--" + token + ")",
          }}
        />
        <code>--{token}</code>
      </Cluster>
    ))}
  </Stack>
)
export const Typography = () => (
  <Stack>
    <h1>Page heading</h1>
    <h2>Section heading</h2>
    <Text>Body text</Text>
    <Text tone="strong">Emphasis</Text>
    <Text tone="muted">Supporting text</Text>
    <small>Field hint</small>
  </Stack>
)
