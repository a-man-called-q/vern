import { recordEffects } from "./business"
import { Conflict, type Atomic } from "./tenants"
import { sql, type SQL } from "drizzle-orm"
import { checkRecords, type Config, type RuntimeScope } from "@vernjs/sdk"
export type Validators = Record<string, (data: Readonly<Record<string, unknown>>) => unknown>
export type Query = (q: SQL) => Promise<Record<string, string>[]>
export class Denied extends Error {}
export class Missing extends Error {}
export class InvalidFields extends Error {}
export function records(
  config: Config,
  query: Query,
  validators: Validators,
  tenant: string,
  requireGrant: (permission: string) => Promise<void>,
  atomic: Atomic,
  uid: string,
): RuntimeScope["db"] {
  async function where(service: string, verb: string) {
    if (!Object.hasOwn(config.services, service)) throw new Denied()
    await requireGrant(service + ":" + verb)
    return sql`tenant=${tenant} AND service=${service}`
  }
  async function body(service: string, data: unknown) {
    try {
      const fields = config.services[service].fields
      const record = checkRecords(fields, data)
      return JSON.stringify(
        Object.hasOwn(validators, service)
          ? checkRecords(fields, await validators[service](record))
          : record,
      )
    } catch {
      throw new InvalidFields()
    }
  }
  return {
    async list(service) {
      const filter = await where(service, "read")
      const rows = await query(
        sql`SELECT key_id,body FROM vern_records WHERE ${filter} ORDER BY key_id DESC LIMIT 200`,
      )
      const statuses =
        config.services[service].approval && rows.length
          ? await query(
              sql`SELECT record,status,revision,creator FROM vern_approvals WHERE ${filter} AND record IN (${sql.join(
                rows.map((r) => sql`${r.key_id}`),
                sql`,`,
              )})`,
            )
          : []
      return rows.map((r) => {
        const status = statuses.find((s) => s.record === r.key_id)
        return {
          id: r.key_id,
          data: JSON.parse(r.body),
          ...(status
            ? {
                status: status.status,
                creator: status.creator === uid,
                revision: Number(status.revision),
              }
            : {}),
        }
      })
    },
    async create(service, data) {
      await where(service, "create")
      const key = Bun.randomUUIDv7()
      await atomic([
        sql`INSERT INTO vern_records VALUES(${tenant},${service},${key},${await body(service, data)}) RETURNING key_id`,
        ...(config.services[service].approval
          ? [
              sql`INSERT INTO vern_approvals VALUES(${tenant},${service},${key},'draft',${uid},0) RETURNING record`,
            ]
          : []),
        ...recordEffects(config, tenant, uid, service, key, "created"),
      ])
      return key
    },
    async update(service, key, data) {
      await mutate(service, key, "update", data)
    },
    async delete(service, key) {
      await mutate(service, key, "delete")
    },
  }
  async function mutate(service: string, key: string, verb: "update" | "delete", data?: unknown) {
    const filter = await where(service, verb)
    const guard = sql`${filter} AND record=${key} AND status IN ('draft','rejected') AND creator=${uid}`
    try {
      await atomic([
        ...(config.services[service].approval
          ? [
              verb === "update"
                ? sql`UPDATE vern_approvals SET revision=revision+1 WHERE ${guard} RETURNING record`
                : sql`DELETE FROM vern_approvals WHERE ${guard} RETURNING record`,
            ]
          : []),
        verb === "update"
          ? sql`UPDATE vern_records SET body=${await body(service, data)} WHERE ${filter} AND key_id=${key} RETURNING key_id`
          : sql`DELETE FROM vern_records WHERE ${filter} AND key_id=${key} RETURNING key_id`,
        ...recordEffects(config, tenant, uid, service, key, verb + "d"),
      ])
    } catch (e) {
      if (e instanceof Conflict) throw new Missing()
      throw e
    }
  }
}
