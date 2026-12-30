import { platform, loadApplication } from "@vernjs/runtime"
import { schema } from "@vernjs/sdk"
import { resolve } from "node:path"
import { writeFileSync } from "node:fs"
const root = process.cwd()
const config = schema.parse(await Bun.file(root + "/.vern/config.json").json())
if (config.database !== "sqlite" || !config.application)
  throw Error("Expected an ERP demo using SQLite")
const secret = (await Bun.file(root + "/.env").text()).match(/^BETTER_AUTH_SECRET=(.+)$/m)?.[1]
const engine = platform(
  config,
  { BETTER_AUTH_SECRET: secret, SQLITE_PATH: root + "/vern.sqlite" },
  {},
  await loadApplication(config),
)
const origin = "http://localhost:" + config.port
const users = ["admin", "owner", "buyer", "manager", "finance", "warehouse"]
const accounts = Object.fromEntries(
  users.map((name) => [name, { email: name + "@example.org", password: crypto.randomUUID() }]),
)
try {
  writeFileSync(root + "/.env.demo.json", JSON.stringify(accounts, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  })
  for (const name of users) {
    const { email, password } = accounts[name]
    await engine.account(email, password)
    await engine.assign(name === "admin" ? "" : "acme", email, [
      name === "admin" || name === "owner" ? name : "employee",
    ])
  }
  await engine.assign("beta", accounts.owner.email, ["owner"])
  await engine.assign("beta", accounts.manager.email, ["employee"])
  async function session(name: string, tenant = "acme") {
    const res = await engine.app.request(origin + "/api/auth/sign-in/email", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(accounts[name]),
    })
    if (!res.ok) throw Error("Demo login failed")
    const cookie = res.headers.get("set-cookie")!.split(";")[0]
    return async (body: object) => {
      const r = await engine.app.request(origin + "/api/erp/" + tenant, {
        method: "POST",
        headers: {
          origin,
          cookie,
          "content-type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify(body),
      })
      if (!r.ok) throw Error(await r.text())
      return (await r.json()) as { id: string }
    }
  }
  const admin = await session("admin"),
    owner = await session("owner")
  await admin({ action: "subscribe", plan: "business" })
  await owner({ action: "policy", threshold: 5000000 })
  for (const [kind, id, parent] of [
    ["company", "acme"],
    ["branch", "jakarta", "acme"],
    ["branch", "bandung", "acme"],
    ["department", "operations", "jakarta"],
    ["warehouse", "central", "operations"],
    ["warehouse", "west", "bandung"],
  ])
    await owner({ action: "unit", kind, id, parent })
  const roles = {
    buyer: ["read", "cost", "create", "submit"],
    manager: ["read", "cost", "approve", "inventory"],
    finance: ["read", "cost", "finance", "invoice", "pay", "ledger", "audit"],
    warehouse: ["read", "receive", "inventory"],
    auditor: ["audit"],
  }
  for (const [id, permissions] of Object.entries(roles))
    await owner({ action: "role", id, permissions, ceiling: 100000000 })
  for (const name of users.slice(2))
    await owner({
      action: "assign",
      email: accounts[name].email,
      unit: "jakarta",
      roles: name === "manager" ? [name, "auditor"] : [name],
    })
  const betaAdmin = await session("admin", "beta"),
    beta = await session("owner", "beta")
  await betaAdmin({ action: "subscribe", plan: "operations" })
  await beta({ action: "unit", kind: "company", id: "beta" })
  await beta({ action: "unit", kind: "branch", id: "jakarta", parent: "beta" })
  await beta({ action: "unit", kind: "warehouse", id: "central", parent: "jakarta" })
  await beta({ action: "role", id: "viewer", permissions: ["read", "inventory"], ceiling: 0 })
  await beta({ action: "assign", email: accounts.manager.email, roles: ["viewer"], unit: "beta" })
  await engine.drainEvents()
  console.log("Demo ready. Local credentials in " + root + "/.env.demo.json")
} finally {
  await engine.close()
}
