import { Database } from "bun:sqlite"
import type { Pool } from "pg"
type Value = string | number | null
export type Query = <T = Record<string, string>>(sql: string, ...params: Value[]) => Promise<T[]>
export function tenantStore(db: Database | Pool, production = false) {
  const sqlite = db instanceof Database ? db : null
  if (sqlite) {
    sqlite.run("PRAGMA foreign_keys=ON")
    sqlite.run("PRAGMA busy_timeout=5000")
  }
  // Keep async work from overlapping on a single SQLite handle.
  let tail = Promise.resolve()
  async function transaction<T>(tenant: string, run: (q: Query) => Promise<T>): Promise<T> {
    let release = () => {}
    if (sqlite) {
      const prev = tail
      tail = new Promise<void>((resolve) => {
        release = resolve
      })
      await prev
    }
    const client = db instanceof Database ? null : await db.connect()
    const query: Query = async <T>(sql: string, ...params: Value[]) => {
      if (!client) return sqlite!.query(sql).all(...params) as T[]
      let index = 0
      return (
        await client.query(
          sql.replaceAll("?", () => "$" + ++index),
          params,
        )
      ).rows as T[]
    }
    try {
      await query(client ? "BEGIN" : "BEGIN IMMEDIATE")
      if (client) {
        if (production) {
          const [role] = await query<{ unsafe: boolean }>(
            "SELECT rolsuper OR rolbypassrls AS unsafe FROM pg_roles WHERE rolname=current_user",
          )
          if (!role || role.unsafe)
            throw Error(
              "Tenant storage requires a PostgreSQL role without superuser or BYPASSRLS in production",
            )
        }
        await query("SELECT set_config('vern.tenant', ?, true)", tenant)
        await query("SELECT pg_advisory_xact_lock(hashtext(?))", "vern-tenant:" + tenant)
      }
      const result = await run(query)
      await query("COMMIT")
      return result
    } catch (e) {
      await query("ROLLBACK").catch(() => {})
      throw e
    } finally {
      client?.release()
      release()
    }
  }
  async function migrate(prefix: string, tables: Record<string, string>, indexes: string[] = []) {
    await transaction("", async (q) => {
      for (const [name, definition] of Object.entries(tables)) {
        const table = prefix + "_" + name
        if (!/^[a-z][a-z0-9_]{0,62}$/.test(table)) throw Error("Invalid table name")
        await q("CREATE TABLE IF NOT EXISTS " + table + " (tenant text NOT NULL," + definition + ")")
        if (!sqlite) {
          await q("ALTER TABLE " + table + " ENABLE ROW LEVEL SECURITY")
          await q("ALTER TABLE " + table + " FORCE ROW LEVEL SECURITY")
          await q("DROP POLICY IF EXISTS tenant_boundary ON " + table)
          await q(
            "CREATE POLICY tenant_boundary ON " +
              table +
              " USING (tenant=current_setting('vern.tenant',true)) WITH CHECK (tenant=current_setting('vern.tenant',true))",
          )
        }
      }
      for (const statement of indexes) await q(statement)
    })
  }
  return { transaction, migrate }
}
