import React, { useEffect, useState } from "react"
import { SearchBox, Stack, Text, Link } from "@vernjs/ui"
export default { title: "Overview/Component catalog" }
type Entry = { title: string; id: string; type: string }
export function Browse() {
  const [entries, set] = useState<Entry[]>()
  const [query, search] = useState("")
  const [error, fail] = useState(false)
  useEffect(() => {
    const abort = new AbortController()
    fetch("./index.json", { signal: abort.signal })
      .then((r) => r.json())
      .then((data) => set(Object.values(data.entries)))
      .catch(() => {
        if (!abort.signal.aborted) fail(true)
      })
    return () => abort.abort()
  }, [])
  const groups = new Map<string, Entry[]>()
  for (const entry of entries ?? []) {
    const [section, group, name] = entry.title.split("/")
    if (
      section !== "Components" ||
      entry.type !== "docs" ||
      !entry.title.toLowerCase().includes(query.trim().toLowerCase())
    )
      continue
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group)!.push({ ...entry, title: name })
  }
  return (
    <Stack>
      <Text tone="muted">Open a component to explore its props, examples and source code.</Text>
      <SearchBox
        aria-label="Filter components"
        placeholder="Filter by component or category"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {!groups.size && (
        <div role="status">
          {error
            ? "Could not load the catalog."
            : entries
              ? "No matching components."
              : "Loading components…"}
        </div>
      )}
      {[...groups]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([group, items]) => (
          <section key={group} style={{ paddingBlock: 12, borderTop: "1px solid var(--border)" }}>
            <h2>{group}</h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(min(155px,100%),1fr))",
                marginTop: 8,
              }}
            >
              {items
                .sort((a, b) => a.title.localeCompare(b.title))
                .map((i) => (
                  <Link
                    style={{ paddingBlock: 6 }}
                    key={i.id}
                    target="_top"
                    href={"./?path=/docs/" + i.id}
                  >
                    {i.title}
                  </Link>
                ))}
            </div>
          </section>
        ))}
    </Stack>
  )
}
