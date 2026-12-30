import { readFileSync } from "node:fs"
import { processes, type RuntimeSource } from "./processes"
import type { Config } from "@vernjs/sdk"
export function files(c: Config, env: string[], v: string, runtimes: RuntimeSource[] = []) {
  const pkg = {
    name: c.name,
    private: true,
    type: "module",
    scripts: {
      setup: "bun src/server.ts setup",
      dev: "bun run build && bun .vern/run.ts all",
      start: "bun .vern/run.ts all",
      build: "bun .vern/run.ts build",
      check: "tsc --noEmit",
      test: "bun test src",
      vern: "vern",
      mcp: "vern-mcp",
    },
    dependencies: {
      "@vernjs/runtime": v,
      "@vernjs/react": v,
      "@vernjs/ui": v,
      "@vernjs/sdk": v,
      react: "19.3.1",
      "react-dom": "19.3.1",
      "@tanstack/react-start": "1.170.3",
      "@tanstack/react-router": "1.172.1",
    },
    devDependencies: {
      "@vernjs/cli": v,
      "@vernjs/mcp": v,
      "@types/bun": "1.5.0",
      "@types/react": "19.3.4",
      "@types/react-dom": "19.3.0",
      "@types/pg": "8.23.1",
      typescript: "7.1.2",
      vite: "8.4.6",
      "@tailwindcss/vite": "4.3.5",
      "@vitejs/plugin-react": "6.4.0",
    },
  }
  const once = {
    "vern.config.ts": `import { defineConfig } from "@vernjs/sdk"
import input from "./.vern/config.json"
export default defineConfig(input as Parameters<typeof defineConfig>[0])
`,
    "src/server.ts": `import { platform,loadApplication } from "@vernjs/runtime"
import config from "../vern.config"
import validators from "../.vern/validators"
import { existsSync,writeFileSync } from "node:fs"
const [command,email,tenant,...roles]=process.argv.slice(2)
if(command==="setup"&&!process.env.BETTER_AUTH_SECRET&&!existsSync(".env")&&process.env.NODE_ENV!=="production"){
 const secret=crypto.randomUUID()+crypto.randomUUID()
 writeFileSync(".env","BETTER_AUTH_SECRET="+secret+"\\n",{flag:"wx",mode:0o600})
 process.env.BETTER_AUTH_SECRET=secret
}
const engine=platform(config,process.env,validators,await loadApplication(config))
if(command){
 try{
 if(command==="setup") await engine.migrate()
 else if(command==="account"&&email&&process.env.NEW_PASSWORD)await engine.account(email,process.env.NEW_PASSWORD)
 else if(command==="invite"&&tenant&&email)console.log(await engine.invite(tenant,email,roles))
 else if(command==="assign"&&tenant&&email)await engine.assign(tenant==="platform"?"":tenant,email,roles)
 else throw Error("Expected setup, account EMAIL with NEW_PASSWORD, or assign EMAIL TENANT ROLES...")
 }finally{await engine.close()}
}else throw Error("Use bun run start")
`,
    "src/config.test.ts": `import {test,expect} from "bun:test"
import config from "../vern.config"
test("all links have services",()=>{for(const a of Object.values(config.applications))for(const s of a.links)expect(config.services[s]).toBeDefined()})
`,
    "tsconfig.json": JSON.stringify(
      {
        compilerOptions: {
          types: ["bun", "react"],
          strict: true,
          noEmit: true,
          jsx: "react-jsx",
          target: "esnext",
          module: "preserve",
          moduleResolution: "bundler",
          skipLibCheck: true,
          resolveJsonModule: true,
        },
        include: ["src", "services", ".vern/run.ts", "vern.config.ts"],
      },
      null,
      2,
    ),
    ".gitignore":
      "node_modules/\n.env*\n!.env.example\n*.sqlite*\ndist/\n**/routeTree.gen.ts\n.tanstack/\n.moon/cache/\n",
    ".dockerignore": "node_modules\n.env*\n.git\n*.sqlite*\ndist\n",
    ".prototools": 'moon = "2.6.5"\nbun = "1.5.0"\n',
    ".moon/workspace.yml":
      'projects:\n  sources:\n    workspace: "."\n  globs: ["apps/*/moon.yml","services/*/moon.yml"]\nvcs:\n  defaultBranch: main\n',
    ".agents/skills/ui-design/SKILL.md": readFileSync(
      new URL("./ui-design/SKILL.md", import.meta.url),
      "utf8",
    ),
    "AGENTS.md":
      "Edit vern.json, run bun run vern sync --apply and check bun run vern doctor. Keep .vern managed. Check tenant permissions on every API. Never commit secrets.\n\nFor every UI design, implementation or review task, read and follow .agents/skills/ui-design/SKILL.md by default.\n",
    "README.md": `# ${c.name}

Run bun install then bun run setup. For PostgreSQL start the database first and set DATABASE_URL.
Create an account with NEW_PASSWORD set in your environment using bun src/server.ts account you@example.org.
Unset NEW_PASSWORD. Run bun src/server.ts assign you@example.org acme owner then bun run dev.
For SaaS also run bun src/server.ts assign you@example.org platform admin.
Run bun run vern doctor before deployment. App routes share one origin and session.
`,
    Dockerfile:
      'FROM oven/bun:1.5.0\nWORKDIR /app\nCOPY . .\nRUN mkdir -p /app/data && chown bun /app/data && bun install --frozen-lockfile && bun run build\nENV NODE_ENV=production VERN_HOST=0.0.0.0\nUSER bun\nCMD ["bun",".vern/run.ts","all"]\n',
  }
  const managed: Record<string, string> = {
    ".vern/config.json": JSON.stringify(c, null, 2) + "\n",
    ".env.example":
      [
        "BETTER_AUTH_SECRET",
        "APP_URL",
        ...(c.database === "postgres" ? ["DATABASE_URL", "POSTGRES_PASSWORD"] : []),
        ...env,
      ]
        .map((k) => k + "=")
        .join("\n") + "\n",
    "moon.yml":
      `tasks:
  dev:
    command: bun run dev
    preset: server
    toolchains: system
` +
      ["build", "check", "test"]
        .map(
          (k) => `  ${k}:
    command: bun run ${k}
    toolchains: system
    inputs: ['src/**/*', 'apps/**/*', 'services/**/*','vern.json', 'vern.config.ts', '.vern/**/*', 'bun.lock', 'package.json', '.prototools', 'tsconfig.json']
${k === "build" ? "    outputs: ['apps/*/dist/**']" : ""}
`,
        )
        .join(""),
  }
  processes(c, managed, runtimes)
  return { pkg, once, managed }
}
