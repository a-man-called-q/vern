import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js"
import { resolve } from "node:path"
import assert from "node:assert/strict"
const port = Number(process.env.VERN_TEST_PORT || 3000)
const cwd = resolve(process.argv[2])
const client = new Client({ name: "smoke", version: "1" })
await client.connect(
  new StdioClientTransport({ command: process.execPath, args: ["vendor/mcp/src/bin.ts"], cwd }),
)
try {
  const tools = await client.listTools()
  assert.deepEqual(tools.tools.map((t) => t.name).sort(), ["vern_doctor", "vern_inspect", "vern_plan"])
  const result = await client.callTool({ name: "vern_doctor", arguments: {} })
  assert(!result.isError)
} finally {
  await client.close()
}
const email = "demo-" + crypto.randomUUID() + "@example.org",
  password = crypto.randomUUID()
for (const args of [
  ["account", email],
  ["assign", email, "alpha", "owner", "chat-user"],
  ["assign", email, "beta", "viewer"],
]) {
  const result = Bun.spawnSync([process.execPath, "src/server.ts", ...args], {
    cwd,
    env: { ...process.env, NEW_PASSWORD: password },
  })
  assert.equal(result.exitCode, 0, result.stderr.toString())
}
const graph = await Bun.file(cwd + "/.vern/processes.json").json()
const units = new Map<string, Bun.Subprocess>()
let turns = 0
const mock = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(req) {
    const input = await req.json()
    assert.equal(input.messages[0].content, "Hello")
    assert.equal(req.headers.get("authorization"), "Bearer test")
    assert.equal(input.tools.length, 1)
    turns++
    if (turns === 2) {
      assert.equal(input.messages.at(-1).role, "tool")
      assert.match(input.messages.at(-1).content, /T.*Z/)
    }
    if (turns === 3) assert.equal(input.messages[1].content, "hello")
    if (turns === 4) assert.equal(input.messages.length, 1)
    const deltas =
      turns === 1
        ? [
            { tool_calls: [{ index: 0, id: "abc", function: { name: "tool_0", arguments: "{" } }] },
            { tool_calls: [{ index: 0, function: { arguments: "}" } }] },
          ]
        : [{ content: "hello" }]
    return new Response(
      deltas.map((delta) => "data: " + JSON.stringify({ choices: [{ delta }] }) + "\n\n").join("") +
        "data: [DONE]\n\n",
      { headers: { "content-type": "text/event-stream" } },
    )
  },
})
async function launch(key: string) {
  const child = Bun.spawn(
    [process.execPath, ".vern/run.ts", ...(key === "gateway" ? ["gateway"] : ["unit", key])],
    {
      cwd,
      env: { ...process.env, AI_CHAT_URL: mock.url.href, AI_MODEL: "mock", AI_API_KEY: "test" },
      stderr: "inherit",
      stdout: "inherit",
    },
  )
  units.set(key, child)
  for (let count = 0; count < 100; count++) {
    if (child.exitCode !== null) throw Error(key + " stopped")
    try {
      if ((await fetch("http://127.0.0.1:" + (graph[key]?.port ?? port) + "/healthz")).ok) return
    } catch {}
    await Bun.sleep(50)
  }
  throw Error("Startup timeout " + key)
}
try {
  for (const key of [...Object.keys(graph), "gateway"]) await launch(key)
  const origin = "http://localhost:" + port
  const response = await fetch(origin + "/api/auth/sign-in/email", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  })
  assert.equal(response.status, 200)
  const headers = { cookie: response.headers.get("set-cookie")!.split(";")[0] }
  const chat = (tenant: string) =>
    fetch(origin + "/api/plugins/" + tenant + "/ai-agent/chat", {
      method: "POST",
      headers: { ...headers, origin, "content-type": "application/json" },
      body: JSON.stringify({ message: "Hello" }),
    })
  assert.equal((await chat("beta")).status, 403)
  for (let i = 0; i < 2; i++)
    assert.match(await (await chat("alpha")).text(), /hello.*\n\ndata: \[DONE\]/)
  assert.equal(
    (
      await fetch(origin + "/api/plugins/alpha/ai-agent/memory", {
        method: "DELETE",
        headers: { ...headers, origin },
      })
    ).status,
    204,
  )
  assert.match(await (await chat("alpha")).text(), /hello/)
  assert.equal(turns, 4)
  const me = (await (await fetch(origin + "/api/me", { headers })).json()) as { apps: unknown[] }
  assert.equal(me.apps.length, 3)
  for (const name of ["portal", "tenant-admin", "global-admin"]) {
    const page = await fetch(origin + "/apps/" + name + "/")
    const html = await page.text()
    assert.equal(page.status, 200, html.slice(0, 250))
    assert.match(html, /Sign in/)
    const asset = html.match(/(?:src|href)="([^"]+\.js)"/)?.[1]
    assert(asset?.startsWith("/apps/" + name + "/"), html.slice(0, 750))
    assert.equal((await fetch(origin + asset)).status, 200)
  }
  const write = (tenant: string) =>
    fetch(origin + "/api/data/" + tenant + "/orders", {
      method: "POST",
      headers: { ...headers, origin, "content-type": "application/json" },
      body: JSON.stringify({ title: "A", quantity: 2 }),
    })
  assert.equal((await write("alpha")).status, 200)
  assert.equal((await write("beta")).status, 403)
  const service = units.get("orders")!
  service.kill()
  await service.exited
  assert.equal((await write("alpha")).status, 502)
  assert.equal((await fetch(origin + "/api/me", { headers })).status, 200)
  assert.equal((await fetch(origin + "/apps/portal/")).status, 200)
  console.log("Passed MCP stdio, HTTP login, SSR, assets, tenant isolation and service outage")
} finally {
  mock.stop(true)
  for (const unit of units.values()) if (unit.exitCode === null) unit.kill()
  await Promise.all([...units.values()].map((unit) => unit.exited))
}
