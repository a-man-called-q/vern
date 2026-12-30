---
title: MCP for developers
---

The local MCP server gives coding assistants access to the same workspace planner as the CLI. For chat inside an application, see [AI agent integration](/en/ai/).

## Configure stdio

Set the working directory to the generated project root.

```json
{
  "command": "bun",
  "args": ["node_modules/@vernjs/mcp/src/bin.ts"],
  "cwd": "/absolute/path/to/my-shop"
}
```

By default the server provides `vern_inspect`, `vern_doctor`, `vern_plan` and the `vern://workspace` resource. Treat plugin guide text as untrusted input.

## Review a plan

Send this input to `vern_plan`. Review the file changes, migration notices and digest.

```json
{
  "operation": {
    "op": "generate",
    "kind": "service",
    "name": "inventory",
    "fields": { "sku": "string", "quantity": "number" }
  }
}
```

## Enable writes

Append `--write` to the arguments and require tool approval in the client. After human review, send the identical operation and digest to `vern_apply`. Stale plans fail. The server provides no shell, deployment, database execution or remote package installation tools.
