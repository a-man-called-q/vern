import { defineRuntimePlugin } from "@vernjs/sdk"

type Message = { role: "assistant" | "user"; content: string }
type Call = { id: string; type: "function"; function: { name: string; arguments: string } }
const encoder = new TextEncoder()

// A provider may split both SSE lines and tool arguments across chunks.
async function* deltas(response: Response) {
  if (
    !response.ok ||
    !response.body ||
    !response.headers.get("content-type")?.startsWith("text/event-stream")
  ) {
    await response.body?.cancel()
    throw Error("Provider unavailable")
  }
  let buffer = ""
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    buffer += chunk
    if (buffer.length > 1048576) throw Error("Frame too large")
    let i
    while ((i = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, i).trim()
      buffer = buffer.slice(i + 1)
      if (!line.startsWith("data:")) continue
      const value = line.slice(5).trim()
      if (value === "[DONE]") return
      const frame = JSON.parse(value)
      if (frame.error) throw Error("Provider error")
      if (frame.choices?.[0]?.delta) yield frame.choices[0].delta
    }
  }
  throw Error("Incomplete response")
}

export default defineRuntimePlugin({
  id: "ai-agent",
  setup(ctx) {
    const { AI_CHAT_URL, AI_MODEL, AI_API_KEY } = ctx.env
    const busy = new Set<string>()
    ctx.tools.register(
      {
        name: "utc-time",
        description: "Get the current UTC time",
        parameters: { type: "object", properties: {}, additionalProperties: false },
      },
      "chat",
      (_scope, input) => {
        if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length)
          throw Error("Expected empty object")
        return new Date().toISOString()
      },
    )
    ctx.route("DELETE", "/memory", {
      action: "chat",
      async handler(scope) {
        if (busy.has(scope.tenant + "/" + scope.user.id)) return new Response(null, { status: 409 })
        await scope.storage.delete("history")
        return new Response(null, { status: 204 })
      },
    })
    ctx.route("POST", "/chat", {
      action: "chat",
      async handler(scope, req) {
        const message = (await req.json().catch(() => null))?.message
        if (typeof message !== "string" || !message.trim() || message.length > 4000)
          return Response.json({ error: "Expected a message of 1–4000 characters" }, { status: 400 })
        if (!AI_CHAT_URL || !AI_MODEL)
          return Response.json({ error: "Configure AI_CHAT_URL and AI_MODEL" }, { status: 503 })
        const url = new URL(AI_CHAT_URL)
        if (
          url.protocol !== "https:" &&
          !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
        )
          throw Error("Use HTTPS")
        const key = scope.tenant + "/" + scope.user.id
        if (busy.has(key)) return new Response(null, { status: 409 })
        busy.add(key)
        const abort = new AbortController()
        const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(60000)])
        try {
          const saved = await scope.storage.get("history")
          const history: Message[] = saved ? JSON.parse(new TextDecoder().decode(saved)) : []
          history.push({ role: "user", content: message })
          const messages: unknown[] = [...history]
          const catalog = await scope.tools.list()
          const tools = catalog.map((tool, index) => ({
            type: "function",
            function: { ...tool, name: "tool_" + index },
          }))
          const request = () =>
            ctx.http.fetch(
              url.href,
              {
                method: "POST",
                redirect: "error",
                signal,
                headers: {
                  "content-type": "application/json",
                  ...(AI_API_KEY ? { authorization: "Bearer " + AI_API_KEY } : {}),
                },
                body: JSON.stringify({
                  model: AI_MODEL,
                  stream: true,
                  messages,
                  ...(tools.length ? { tools } : {}),
                }),
              },
              { timeout: 60000 },
            )
          let response = await request()
          if (!response.ok || !response.headers.get("content-type")?.startsWith("text/event-stream")) {
            await response.body?.cancel()
            throw Error("Provider unavailable")
          }
          return new Response(
            new ReadableStream({
              cancel() {
                abort.abort()
              },
              async start(controller) {
                try {
                  let answer = ""
                  for (let round = 0; round < 4; round++) {
                    const calls = new Map<number, Call>()
                    let text = ""
                    for await (const delta of deltas(response)) {
                      if (typeof delta.content === "string") {
                        text += delta.content
                        answer += delta.content
                        if (answer.length > 32000) throw Error("Answer too long")
                        controller.enqueue(
                          encoder.encode(
                            "data: " +
                              JSON.stringify({ choices: [{ delta: { content: delta.content } }] }) +
                              "\n\n",
                          ),
                        )
                      }
                      for (const part of delta.tool_calls ?? []) {
                        if (!Number.isInteger(part.index) || part.index < 0 || part.index >= 4)
                          throw Error("Too many calls")
                        const call = calls.get(part.index) ?? {
                          id: "",
                          type: "function",
                          function: { name: "", arguments: "" },
                        }
                        call.id += part.id ?? ""
                        call.function.name += part.function?.name ?? ""
                        call.function.arguments += part.function?.arguments ?? ""
                        if (JSON.stringify(call).length > 8192) throw Error("Tool input too long")
                        calls.set(part.index, call)
                      }
                    }
                    if (!calls.size) {
                      history.push({ role: "assistant", content: answer })
                      await scope.storage.put(
                        "history",
                        encoder.encode(JSON.stringify(history.slice(-12))),
                      )
                      controller.enqueue(encoder.encode("data: [DONE]\n\n"))
                      return
                    }
                    if (round === 3) throw Error("Tool limit")
                    messages.push({
                      role: "assistant",
                      content: text || null,
                      tool_calls: [...calls.values()],
                    })
                    for (const call of calls.values()) {
                      const tool =
                        catalog[tools.findIndex((t) => t.function.name === call.function.name)]
                      if (!tool || !call.id) throw Error("Unknown tool")
                      const result = await scope.tools.call(
                        tool.name,
                        JSON.parse(call.function.arguments),
                      )
                      messages.push({
                        role: "tool",
                        tool_call_id: call.id,
                        content: JSON.stringify(result ?? null).slice(0, 16000),
                      })
                    }
                    response = await request()
                  }
                } catch {
                  if (!abort.signal.aborted)
                    controller.enqueue(
                      encoder.encode('event: error\ndata: {"error":"Chat failed"}\n\n'),
                    )
                } finally {
                  busy.delete(key)
                  if (!abort.signal.aborted) controller.close()
                }
              },
            }),
            { headers: { "content-type": "text/event-stream", "cache-control": "no-store" } },
          )
        } catch {
          busy.delete(key)
          return Response.json({ error: "Chat unavailable" }, { status: 502 })
        }
      },
    })
  },
})
