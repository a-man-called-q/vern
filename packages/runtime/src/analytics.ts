import { sql } from "drizzle-orm"
import { authorize } from "@vernjs/access"
import { moduleStatus, type Config } from "@vernjs/sdk"
import { tenants, type Api } from "./tenants"
import type { Query } from "./records"

export function mountAnalytics(app: Api, config: Config, query: Query) {
  app.get("/api/analytics/:tenant", async (c) => {
    const tenant = c.req.param("tenant"),
      user = c.get("identity")
    if (!user.memberships.some((m) => m.tenant === tenant && m.roles.length))
      return c.json({ error: "Denied" }, 403)
    const disabled = moduleStatus(config, await tenants(config, query).read(tenant)).filter(
      (m) => !m.active,
    )
    const panels = []
    for (const metric of config.metrics ?? []) {
      if (
        disabled.some((m) => m.id === metric.plugin) ||
        !authorize(config, user, "organization", tenant, metric.service + ":read")
      )
        continue
      const field =
        config.database === "sqlite"
          ? sql`json_extract(body,${"$." + metric.field})`
          : sql`CAST((CAST(body AS jsonb) ->> CAST(${metric.field} AS text)) AS double precision)`
      const aggregate = {
        count: sql`COUNT(*)`,
        sum: sql`SUM(${field})`,
        avg: sql`AVG(${field})`,
        min: sql`MIN(${field})`,
        max: sql`MAX(${field})`,
      }[metric.aggregate]
      const [row] = await query(
        sql`SELECT ${aggregate} AS total FROM vern_records WHERE tenant=${tenant} AND service=${metric.service}`,
      )
      const value = row.total == null ? null : Number(row.total)
      panels.push({
        id: metric.id,
        label: metric.label,
        value,
        warning: value !== null && metric.warnBelow !== undefined && value < metric.warnBelow,
      })
    }
    return c.json(panels)
  })
}
