import type { Config } from "@vernjs/sdk"
export type RuntimeSource = { id: string; actions: string[]; env: string[]; entry: string }
export function processes(c: Config, managed: Record<string, string>, runtimes: RuntimeSource[] = []) {
  const apps = Object.keys(c.applications).sort(),
    services = Object.keys(c.services).sort()
  const names = [...apps, ...services]
  const graph: Record<string, { port: number; kind: "app" | "service" }> = {}
  for (const [i, key] of names.entries()) {
    const port = c.port + 1 + i
    if (port > 65535) throw Error("Port range exceeds 65535")
    graph[key] = { port, kind: apps.includes(key) ? "app" : "service" }
  }
  managed[".vern/processes.json"] = JSON.stringify(graph, null, 2) + "\n"
  managed[".vern/run.ts"] = `import config from '../vern.config'
import graph from './processes.json'
import { runCluster } from '@vernjs/runtime/cluster'
await runCluster(config, graph, process.argv.slice(2)${runtimes.length ? ", " + JSON.stringify(runtimes, null, 2) + ", async () => (await import('./validators')).default" : ""})
`
  for (const key of services) {
    managed["services/" + key + "/server.ts"] = `import { serveData } from '@vernjs/runtime/cluster'
import validate from './index'
import config from '../../vern.config'
import graph from '../../.vern/processes.json'
serveData(config,'${key}',graph['${key}'].port,validate)
`
  }
  for (const key of apps) {
    const root = "apps/" + key + "/"
    managed[root + "vite.config.ts"] = `import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
 base:'/apps/${key}/',
 resolve:{dedupe:['react','react-dom','@tanstack/react-router']},
 plugins:[tailwindcss(),tanstackStart(), react()]
})
`
    managed[root + "src/router.tsx"] = `import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'
export function getRouter(){return createRouter({routeTree,basepath:'/apps/${key}'})}
declare module '@tanstack/react-router' { interface Register {router:ReturnType<typeof getRouter>} }
`
    managed[root + "src/routes/__root.tsx"] =
      `import {createRootRoute,HeadContent,Outlet,Scripts} from '@tanstack/react-router'
export const Route=createRootRoute({component:Document})
function Document(){return <html lang="en"><head><meta charSet="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${key} · ${c.name}</title><HeadContent/></head><body><main><Outlet/></main><Scripts/></body></html>}
`
    managed[root + "src/presentation.json"] = JSON.stringify(c.presentation ?? {}, null, 2) + "\n"
    managed[root + "src/routes/index.tsx"] = `import {createFileRoute} from '@tanstack/react-router'
import {Workspace} from '@vernjs/react'
import '@vernjs/ui/styles.css'
import Home from '../../index'
import presentation from '../presentation.json'
import type { Presentation } from '@vernjs/sdk'
export const Route=createFileRoute('/')({component:Page})
function Page(){return <Workspace presentation={presentation as Presentation} name="${c.name}" currentApp="${key}" custom={${!!c.application?.screens.includes(key)}} screens={{'${key}':Home}}/>}
`
    managed[root + "tsconfig.json"] = JSON.stringify(
      { extends: "../../tsconfig.json", include: ["src", "index.tsx", "vite.config.ts"] },
      null,
      2,
    )
  }
  for (const key of names) {
    const app = apps.includes(key)
    const folder = (app ? "apps/" : "services/") + key
    managed[folder + "/moon.yml"] = `id: ${app ? "web" : "svc"}-${key}
language: typescript
tasks:
  serve:
    command: bun .vern/run.ts unit ${key}
    toolchains: system
    preset: server
    options:
      runFromWorkspaceRoot: true
${
  app
    ? `  bundle:
    command: bun .vern/run.ts build ${key}
    toolchains: system
    inputs: ['src/**/*', 'index.tsx', 'vite.config.ts', '/bun.lock', '/package.json', '/.prototools']
    outputs: ['dist/**']
    options:
      runFromWorkspaceRoot: true
`
    : ""
}`
  }
  if (c.plugins.includes("docker")) {
    const pg = c.database === "postgres"
    const shared = `    build: .
    env_file: .env
    environment:
      VERN_HOST: 0.0.0.0
      VERN_COMPOSE: "1"
${pg ? "    depends_on:\n      db:\n        condition: service_healthy" : '      SQLITE_PATH: /app/data/vern.sqlite\n    volumes: ["data:/app/data"]'}`
    managed["compose.yaml"] = `services:
  gateway:
${shared}
    command: ["bun", ".vern/run.ts", "gateway"]
    ports: ["127.0.0.1:${c.port}:${c.port}"]
${
  c.application?.worker
    ? `  worker:
${shared}
    command: ["bun", ".vern/run.ts", "worker"]`
    : ""
}
${names
  .map(
    (key) => `  ${graph[key].kind}-${key}:
${apps.includes(key) ? "    build: .\n    environment:\n      VERN_HOST: 0.0.0.0" : shared}
    command: ["bun", ".vern/run.ts", "unit", "${key}"]`,
  )
  .join("\n")}
${
  pg
    ? `  db:
    image: postgres:17-alpine
    environment:
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD}
    healthcheck:
      test: ["CMD", "pg_isready", "-U", "postgres"]
    volumes: ["data:/var/lib/postgresql/data"]`
    : ""
}
volumes:
  data: {}
`
  }
}
