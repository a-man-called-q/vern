---
title: AI agent integration
---

The `ai-agent` example streams chat, retains the six latest completed turns per user and tenant, and exposes a read-only UTC clock tool.

## Install the example

Run these commands from a SaaS project next to `core`. Adjust the path if your checkout uses another directory name.

```sh
mkdir -p plugins src/plugins
cp ../core/examples/ai-agent/ai-agent.json plugins/
cp ../core/examples/ai-agent/ai-agent.ts src/plugins/
bun run vern add ai-agent
bun run vern add ai-agent --apply
bun run setup
bun src/server.ts assign owner@example.org acme owner chat-user
```

## Configure a provider

Set these variables in the server's private `.env`. Choose a chat completions endpoint with streaming function calls. Use HTTPS or loopback HTTP.

| Variable | Value |
| --- | --- |
| `AI_CHAT_URL` | Full endpoint URL |
| `AI_MODEL` | Available model ID |
| `AI_API_KEY` | Key if required |

## Test a chat

Restart the gateway and run this in the browser console of the signed-in app.

```js
const url = "/api/plugins/acme/ai-agent"
const response = await fetch(url + "/chat", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ message: "What time is it in UTC? Use the clock tool." })
})
console.log(response.status, await response.text())
```

The model can make three rounds of up to four tool calls each. This snippet buffers the stream for inspection in the console.

## Privacy and history

The provider receives history, the new message, tool descriptions and results. Clear history with `DELETE /api/plugins/acme/ai-agent/memory`. Require human approval for changes using [workflows](/en/workflows/).
