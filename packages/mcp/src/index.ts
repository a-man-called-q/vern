import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { z } from "zod"
import { operation } from "@vernjs/sdk"
import { doctor, inspect, plan, version } from "@vernjs/core"
export function server(root: string, writable = false) {
  const mcp = new McpServer({ name: "vern", version })
  const result = (x: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(x) }] })
  mcp.registerTool(
    "vern_inspect",
    {
      description: "List apps, services, role grants and plugin contributions",
      annotations: { readOnlyHint: true },
    },
    async () => result(inspect(root)),
  )
  mcp.registerTool(
    "vern_doctor",
    { description: "Check workspace drift", annotations: { readOnlyHint: true } },
    async () => result(doctor(root)),
  )
  mcp.registerTool(
    "vern_plan",
    {
      description: "Preview a workspace change. Review before applying.",
      inputSchema: { operation },
      annotations: { readOnlyHint: true },
    },
    async ({ operation }) => {
      const { notes, paths, digest, changes } = plan(root, operation)
      return result({
        notes,
        paths,
        digest,
        changes: changes.filter((c) => c.file !== ".env.example" && c.file !== "package.json"),
      })
    },
  )
  if (writable)
    mcp.registerTool(
      "vern_apply",
      {
        description: "Apply a reviewed plan to this workspace",
        inputSchema: { operation, digest: z.string() },
      },
      async ({ operation, digest }) => {
        const p = plan(root, operation)
        if (p.digest !== digest) throw Error("Stale plan")
        p.apply()
        return result({ paths: p.paths })
      },
    )
  mcp.registerResource(
    "workspace",
    "vern://workspace",
    { mimeType: "application/json" },
    async (uri) => ({ contents: [{ uri: uri.href, text: JSON.stringify(inspect(root).view) }] }),
  )
  return mcp
}
