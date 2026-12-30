import { sql } from "drizzle-orm"
import type { Query } from "./records"

export async function migrateJobs(query: Query) {
  await query(sql`CREATE TABLE IF NOT EXISTS vern_jobs (
 tenant text NOT NULL, job_id text NOT NULL, uid text NOT NULL, handler text NOT NULL,
 payload text NOT NULL, depth integer NOT NULL, attempts integer NOT NULL DEFAULT 0,
 due bigint NOT NULL, lease text, state text NOT NULL DEFAULT 'queued', failures text NOT NULL DEFAULT '[]',
 PRIMARY KEY(tenant,job_id))`)
  await query(sql`CREATE INDEX IF NOT EXISTS vern_jobs_due ON vern_jobs(handler,state,due)`)
}
export type Job = {
  tenant: string
  uid: string
  handler: string
  depth: number
  data: unknown
  id: string
}
export function queue(query: Query) {
  async function enqueue(job: Omit<Job, "id">) {
    const payload = JSON.stringify(job.data)
    if (!payload || Buffer.byteLength(payload) > 1048576) throw Error("Expected JSON job under 1 MiB")
    const id = Bun.randomUUIDv7()
    await query(
      sql`INSERT INTO vern_jobs (tenant,job_id,uid,handler,payload,depth,due) VALUES (${job.tenant},${id},${job.uid},${job.handler},${payload},${job.depth},${Date.now()})`,
    )
    return id
  }
  async function drain(handler: string, run: (job: Job) => Promise<unknown>, now = Date.now()) {
    const tenants = await query(
      sql`SELECT DISTINCT tenant FROM vern_jobs WHERE handler=${handler} AND state='queued' AND due<=${now}`,
    )
    for (const { tenant } of tenants) {
      const lease = crypto.randomUUID()
      const [row] =
        await query(sql`UPDATE vern_jobs SET lease=${lease},due=${now + 120000},attempts=attempts+1
      WHERE tenant=${tenant} AND state='queued' AND due<=${now} AND job_id=(
       SELECT job_id FROM vern_jobs WHERE tenant=${tenant} AND handler=${handler} AND state='queued' AND due<=${now} ORDER BY due,job_id LIMIT 1)
      RETURNING *`)
      if (!row) continue
      const match = sql`tenant=${tenant} AND job_id=${row.job_id} AND lease=${lease}`
      const attempts = Number(row.attempts)
      try {
        if (attempts > 3) throw Error("Lease expired")
        await run({
          id: row.job_id,
          tenant,
          uid: row.uid,
          handler,
          data: JSON.parse(row.payload),
          depth: Number(row.depth),
        })
      } catch {
        const failures = JSON.stringify([
          ...JSON.parse(row.failures),
          { attempt: attempts, time: Date.now() },
        ])
        await query(
          sql`UPDATE vern_jobs SET state=${attempts >= 3 ? "failed" : "queued"},due=${Date.now() + 1000 * 2 ** attempts},failures=${failures},lease=NULL WHERE ${match}`,
        )
        continue
      }
      await query(sql`UPDATE vern_jobs SET state='done',payload='null',lease=NULL WHERE ${match}`)
    }
  }
  return { enqueue, drain }
}
