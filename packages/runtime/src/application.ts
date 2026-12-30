import type { Hono } from "hono"
import type { Identity } from "@vernjs/access"
import type { Config } from "@vernjs/sdk"
import type { tenantStore } from "@vernjs/database"
import { resolve } from "node:path"
export type BusinessEvent = Readonly<{
  tenant: string
  id: string
  action: string
  target: string
  actor: string
}>
export type Handler = (event: BusinessEvent) => void | Promise<void>

export type ApplicationRouter = Hono<{ Variables: { identity: Identity } }>
export type Application = (context: { config: Config; store: ReturnType<typeof tenantStore> }) => {
  mount: (router: ApplicationRouter) => void
  migrate?: () => Promise<void>
  drain?: (tenant: string, handle?: Handler) => Promise<number>
  membership?: (tenant: string, uid: string, roles: string[], actor: string) => Promise<void>
}
export async function loadApplication(
  config: Config,
  root = process.cwd(),
): Promise<Application | undefined> {
  if (!config.application) return
  const factory = (await import(resolve(root, "src/application.ts"))).default
  if (typeof factory !== "function") throw Error("Expected a default application factory")
  return factory
}
