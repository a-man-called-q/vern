import { test, expect } from "bun:test"
import { localStarter, initial, create, doctor } from "../packages/core/src"
import { platform } from "../packages/runtime/src"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { Database } from "bun:sqlite"
import { Pool } from "pg"
import { business } from "../packages/create-vern/starters/erp/files/src/purchasing"
const project = (driver: "sqlite" | "postgres" = "sqlite") =>
  localStarter(initial("sample", "saas", driver), "packages/create-vern/starters/erp")
test("ERP preset scaffolds and syncs", () => {
  const root = mkdtempSync(tmpdir() + "/erp-gen-")
  create(root, project().config, project())
  expect(doctor(root).ok).toBe(true)
})
for (const driver of ["sqlite", "postgres"] as const) {
  if (driver === "postgres" && !process.env.VERN_TEST_POSTGRES) continue
  test(driver + " ERP purchasing, scopes, entitlements, exact posting and event delivery", async () => {
    const sqlite = mkdtempSync(tmpdir() + "/erp-db-") + "/test.sqlite"
    const engine = platform(
      project(driver).config,
      {
        DATABASE_URL: process.env.VERN_TEST_POSTGRES,
        SQLITE_PATH: sqlite,
        BETTER_AUTH_SECRET: crypto.randomUUID(),
      },
      {},
      business,
    )
    const tenant = "org-" + crypto.randomUUID(),
      other = "other-" + crypto.randomUUID()
    const origin = "http://localhost:3000"
    async function login(role: string) {
      const email = crypto.randomUUID() + "@example.org",
        password = crypto.randomUUID()
      await engine.account(email, password)
      await engine.assign(role === "admin" ? "" : tenant, email, [role])
      const res = await engine.app.request(origin + "/api/auth/sign-in/email", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      })
      expect(res.status).toBe(200)
      const cookie = res.headers.get("set-cookie")!.split(";")[0]
      async function call(
        body?: object,
        status: number | number[] = 200,
        key: string = crypto.randomUUID(),
        org = tenant,
      ) {
        const res = await engine.app.request(origin + "/api/erp/" + org, {
          method: body ? "POST" : "GET",
          headers: { origin, cookie, "content-type": "application/json", "Idempotency-Key": key },
          body: JSON.stringify(body),
        })
        const data = status === 500 ? null : ((await res.json()) as any)
        if (Array.isArray(status)) {
          expect(status).toContain(res.status)
          return res.status
        }
        expect(res.status, JSON.stringify({ body, data })).toBe(status)
        return data
      }
      return { email, call }
    }
    try {
      await engine.migrate()
      await engine.migrate()
      const { call: admin } = await login("admin"),
        { call: owner } = await login("owner"),
        buyer = await login("employee"),
        review = await login("employee"),
        warehouse = await login("employee")
      const subscribe = { action: "subscribe", plan: "business" }
      await owner(undefined, 403)
      await owner(subscribe, 403)
      await admin(subscribe)
      await admin(subscribe, 200, undefined, other)
      await admin(undefined, 403)
      await owner(undefined, 403, undefined, other)
      await owner({ action: "policy", threshold: 100 })
      for (const [kind, id, parent] of [
        ["company", "company"],
        ["branch", "east", "company"],
        ["branch", "west", "company"],
        ["department", "sales", "east"],
        ["warehouse", "depot", "sales"],
        ["warehouse", "remote", "west"],
      ])
        await owner({ action: "unit", kind, id, parent })
      await owner({ action: "unit", kind: "warehouse", id: "invalid", parent: "company" }, 400)
      const role = (id: string, permissions: string[], ceiling = 0) =>
        owner({ action: "role", id, permissions, ceiling })
      await role("buyer", ["create", "read", "submit", "cost", "approve"], 1000)
      await role("lead", ["approve", "finance", "read", "cost"], 100)
      await role("receiver", ["read", "receive", "inventory"])
      await role("viewer", ["read"], 500)
      const grant = (email: string, roles: string[]) =>
        owner({ action: "assign", email, unit: "east", roles })
      await grant(buyer.email, ["buyer"])
      await grant(review.email, ["lead", "viewer"])
      await grant(warehouse.email, ["receiver"])
      const createOrder = {
        action: "create",
        warehouse: "depot",
        price: 60,
        sku: "x",
        quantity: 2,
        supplier: "supplier",
      }
      await buyer.call({ ...createOrder, warehouse: "remote" }, 403)
      await buyer.call({ ...createOrder, price: 1.5 }, 400)
      await owner({ ...createOrder, warehouse: "remote" })
      const key = crypto.randomUUID()
      const { id } = await buyer.call(createOrder, 200, key)
      expect((await buyer.call(createOrder, 200, key)).id).toBe(id)
      await buyer.call({ ...createOrder, price: 12 }, 409, key)
      const step = (action: string, revision: number) => ({ action, revision, order: id })
      await buyer.call(step("submit", 0))
      await buyer.call(step("approve", 1), 403)
      await review.call(step("approve", 1), 403)
      await role("lead", ["approve", "finance", "read", "cost"], 120)
      await review.call(step("approve", 1))
      await review.call(step("finance", 2), 403)
      await owner(step("finance", 2))
      const data = await warehouse.call()
      expect(data.orders).toHaveLength(1)
      expect(data.orders[0].price).toBeUndefined()
      expect(data.audit).toHaveLength(0)
      await grant(warehouse.email, [])
      await warehouse.call(step("receive", 3), 404)
      await grant(warehouse.email, ["receiver"])
      if (driver === "sqlite") {
        const db = new Database(sqlite)
        db.run(
          "CREATE TRIGGER fail_post BEFORE INSERT ON erp_journal BEGIN SELECT RAISE(ABORT,'Simulated journal failure'); END",
        )
        const original = console.error
        try {
          console.error = () => {}
          await warehouse.call(step("receive", 3), 500)
        } finally {
          console.error = original
        }
        db.run("DROP TRIGGER fail_post")
        db.close()
        const rolled = await owner()
        expect(rolled.stock).toHaveLength(0)
        expect(rolled.orders.find((o: any) => o.id === id).status).toBe("approved")
      }
      const results = await Promise.all([
        warehouse.call(step("receive", 3), [200, 409]),
        warehouse.call(step("receive", 3), [200, 409]),
      ])
      expect(results.sort()).toEqual([200, 409])
      await warehouse.call(step("receive", 3), 409)
      await admin({ ...subscribe, plan: "operations" })
      await owner(step("invoice", 4), 403)
      await admin(subscribe)
      await owner(step("invoice", 4))
      await owner(step("pay", 5))
      const attempts: string[] = []
      await expect(
        engine.drainEvents((event) => {
          if (event.tenant === tenant) {
            attempts.push(event.id)
            throw Error("worker failure")
          }
        }),
      ).rejects.toThrow("Failed to process")
      expect(
        await engine.drainEvents((event) => {
          if (event.tenant === tenant) attempts.push(event.id)
        }),
      ).toBeGreaterThan(0)
      expect(attempts[0]).toBe(attempts[1])
      expect(await engine.drainEvents()).toBe(0)
      const state = await owner()
      expect(state.journal.map((r: any) => Number(r.amount))).toEqual([120, 120, 120])
      expect(Number(state.stock[0].quantity)).toBe(2)
      expect(state.audit.filter((a: any) => a.action === "receive")).toHaveLength(1)
      expect(state.audit.every((a: any) => !!a.summary)).toBe(true)
      if (driver === "postgres") {
        const pool = new Pool({ connectionString: process.env.VERN_TEST_POSTGRES })
        try {
          const [user] = (
            await pool.query("SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user")
          ).rows
          if (!user.rolsuper && !user.rolbypassrls) {
            expect((await pool.query("SELECT * FROM erp_orders")).rows).toHaveLength(0)
            const conn = await pool.connect()
            try {
              await conn.query("BEGIN")
              await conn.query("SELECT set_config('vern.tenant',$1,true)", [other])
              expect(
                (await conn.query("SELECT * FROM erp_orders WHERE tenant=$1", [tenant])).rows,
              ).toHaveLength(0)
              await expect(
                conn.query(
                  "INSERT INTO erp_units(tenant,id,kind) VALUES($1,'unauthorized','company')",
                  [tenant],
                ),
              ).rejects.toMatchObject({ code: "42501" })
            } finally {
              await conn.query("ROLLBACK")
              conn.release()
            }
          }
        } finally {
          await pool.end()
        }
      }
      const draft = (await buyer.call(createOrder)).id
      await buyer.call({ action: "submit", order: draft, revision: 0 })
      await review.call({ action: "reject", order: draft, revision: 1 })
      await buyer.call({ action: "revise", order: draft, revision: 2 })
      await buyer.call({
        action: "edit",
        order: draft,
        revision: 3,
        sku: "y",
        supplier: "updated",
        price: 1,
        quantity: 1,
      })
      await buyer.call({ action: "submit", order: draft, revision: 4 })
      await review.call({ action: "approve", order: draft, revision: 5 })
      expect((await owner()).orders.find((o: any) => o.id === draft).status).toBe("approved")
      await engine.assign(tenant, warehouse.email, [])
      await engine.assign(tenant, warehouse.email, ["employee"])
      expect((await warehouse.call()).orders).toHaveLength(0)
      await admin({ ...subscribe, plan: "suspended" })
      await owner(undefined, 403)
    } finally {
      await engine.close()
    }
  }, 30000)
}
