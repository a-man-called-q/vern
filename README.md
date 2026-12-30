# Vern

Build a multi-tenant application with Bun, Hono, Better Auth, TanStack Start and Moon. Developers and MCP clients use the same workspace operations. Vern is an MIT-licensed development preview. The new packages have not been published. Use the local installer below.

## Read Vern Docs

Run `bun run docs:build` and then `bun run docs:preview` from this repository. Open the local URL for searchable documentation in Indonesian and English. See [Vern Docs](website/README.md) for editing and static hosting.

## Run a complete project from this checkout

Install the versions in .prototools with proto, then run these commands from the repository root. Choose an empty destination whose last path segment is a lowercase project name.

```sh
proto install
bun install --frozen-lockfile --ignore-scripts
bun run create:local ../my-shop saas
cd ../my-shop
bun src/server.ts invite owner@example.org acme owner
bun run dev
```

Copy the one-time code from your own terminal. Open http://localhost:3000/apps/tenant-admin/, expand **Accept an invitation**, paste the code and choose a password of at least 12 characters. Sign in with the invited email and password. In tenant admin, create an order and open the portal to see the same record. Invitations expire after one day. Issue a new code if account creation fails after the code was consumed.

The local installer packs the workspace packages, extracts them into vendor, installs dependencies, initializes SQLite and runs checks. Keep vendor for this preview. The separate `bun run create:app my-shop --preset saas` command emits only the future registry-based scaffold. The old npm installer targets a different generation of Vern. Do not install the unpublished scope from a public registry.

## Preview Vern UI

Run `bun run storybook` and open [the UI catalog](http://127.0.0.1:6007) to inspect login, forms, workspace navigation and loading states. Use `bun run playground` to experiment with tokens, themes and responsive tables. Generated web apps include [Vern UI](docs/ui.md) automatically.

## Give one account different roles

From the generated project, run the following after accepting the invitation. Refresh the page to switch apps.

```sh
bun src/server.ts assign owner@example.org beta viewer
bun src/server.ts assign owner@example.org platform admin
bun src/server.ts assign owner@example.org acme owner operator
```

Each assign replaces the role list for one scope. Omit roles to revoke membership. Platform admin can manage tenant memberships. Reading tenant data requires a separate tenant grant. A tenant is a slug attached to memberships and records. This release has no separate organization profile or billing model. Users in multiple organizations select a destination explicitly in the app switcher. Keep server CLI access restricted to operators.

## Configure tenant modules

Try the [expense approval walkthrough](docs/modules.md) for per-tenant activation, subscription settings, audit history, notifications and dashboard metrics. Run setup when upgrading an existing database.

## Add a feature

For custom endpoints, services, events and jobs, see the [Runtime Plugin SDK](docs/plugins.md#runtime-plugin-sdk) and [streaming chat example](examples/ai-agent/ai-agent.ts).

The generator creates a service validator and an app component, then adds dedicated processes, Moon projects and gateway routes. Each change previews by default. Inspect the plan before appending `--apply`.

```sh
bun run vern generate service inventory --fields sku:string,stock:number --apply
bun run vern generate app warehouse --links inventory --apply
bun run vern generate role stockist --permissions warehouse:open,inventory:read,inventory:create --apply
bun src/server.ts assign owner@example.org beta viewer stockist
bun run vern doctor
bun run check
bun run test
bun run build
```

Restart the dev server after changing the client. Customize `apps/warehouse/index.tsx` and `services/inventory/index.ts` directly. Check [plugin authoring and MCP](docs/plugins.md) for the plugin and automation workflows.

| Preset | Initial modules |
| --- | --- |
| minimal | Identity and the shared server without domain modules |
| api | Orders API |
| internal | Orders API and tenant admin |
| saas | Orders API, global admin, tenant admin and portal |
| erp | [Purchasing ERP](docs/erp.md) with scoped roles, approval, receipts, stock, journal, audit and subscriptions |

## Build an application

[Starters](docs/starters.md) copy editable code into your workspace once. Add business routes in `src/application.ts`, keep domain logic in `src/` and customize screens in `apps/`. You can distribute your own starter without modifying Vern.

## Run the ERP demo

Use an empty destination. The local demo creates two organizations and six test accounts with random passwords stored in the generated project's private .env.demo.json.

```sh
bun run create:local ../my-erp erp --port 3200
cd ../my-erp
bun src/demo.ts
bun run start
```

Open [Backoffice](http://localhost:3200/apps/backoffice/?tenant=acme) as the buyer. Follow the [walkthrough](docs/erp.md) for approval, receipt and payment recording. The ERP starter uses relational tables and a separate background worker. The Dim example below demonstrates a separate CRUD module.

## Generate a module from Dim

Use the [Purchasing example](examples/purchasing/main.dim) from a generated project next to this checkout. The compiled JSON works without installing Dim.

```sh
bun run vern generate module ../core/examples/purchasing/model.json
bun run vern generate module ../core/examples/purchasing/model.json --apply
bun run vern generate role buyer --permissions purchasing:open,purchases:read,purchases:create --apply
bun run vern doctor
```

With a trusted Dim CLI on PATH, substitute `main.dim` for `model.json` to compile the source directly. See [Dim import rules](docs/plugins.md#import-a-dim-module) for field types, permissions and MCP usage.

## Process model

The SaaS preset starts five Bun processes under a local supervisor. Clients use one origin. The gateway handles Better Auth, invitations and memberships. It forwards each data request to the relevant Hono service, which verifies the session and current tenant permissions against the shared database. A stopped service returns 502 on its route while the other processes keep serving.

| Default port | Process | Public path |
| --- | --- | --- |
| 3000 | Gateway | /api/auth, /api/me, /api/members |
| 3001 | Global admin | /apps/global-admin/ |
| 3002 | Portal | /apps/portal/ |
| 3003 | Tenant admin | /apps/tenant-admin/ |
| 3004 | Orders | /api/data/{tenant}/orders |

Each app builds a separate Vite client and TanStack Start SSR server. The gateway strips cookies and authorization headers before rendering the public shell. The browser loads private data after hydration. Keep app code trusted since it runs on the shared origin. API-only presets have no web entry point.

Run `bun run dev` to build and start everything. Rebuild after UI changes. Use `bun run start` to reuse existing builds. To manage processes separately, run these commands in separate terminals after a build.

```sh
bun .vern/run.ts gateway
bun .vern/run.ts unit orders
bun .vern/run.ts unit portal
```

Moon also exposes `web-portal:bundle`, `web-portal:serve` and `svc-orders:serve`. Read .vern/processes.json for assigned ports. Adding an app or service can shift ports, so restart the affected processes and gateway together. Each process exposes /healthz.

## Workspace ownership

- Edit `vern.json` for project declarations. Run `bun run vern sync` to review, then `bun run vern sync --apply`. The typed `vern.config.ts` imports the normalized configuration. Tooling reads JSON and does not evaluate that TypeScript file.
- Commit `.vern`, lockfile, Moon tasks, Compose, and schema examples. Generated hashes detect direct edits to managed files. Restore those files from Git before syncing. Customize app and service index files and src/server.ts. Vern manages generated routers, service entry points and build wiring listed in .vern/state.json.
- Keep secrets out of manifests, plugin guides and code. Setup generates a local secret only when no .env exists. Use a stable random BETTER_AUTH_SECRET and HTTPS APP_URL in production. Setup applies Better Auth migrations and creates record and membership tables. Review schema changes and back up the database before running setup on existing data.

## Upgrade a workspace

Checkpoint your project and back up the database. From a newer Vern checkout, upgrade a locally installed project with a temporary registry bound to loopback.

```sh
bun run upgrade:local ../my-shop
bun run upgrade:local ../my-shop --apply
```

For registry distributions use `bun run vern upgrade` in the generated project. It queries the CLI latest tag and checks that each framework package has the same stable release. Pin an exact version with `--to x.y.z` for major changes. Downgrades are rejected. Preview lists the release and packages. Applying with `--apply` installs dependencies, runs the new CLI and updates generated files. Only use a trusted registry. Vendored projects require explicit `--registry URL` when applying a new release. Use `--offline` to plan with the currently installed CLI, including local manifest changes.

The 1.0 migration updates matching default scripts and keeps custom source. Port custom routes from src/server.ts before switching traffic to the new gateway. Review migration notices and the lockfile. Run `bun run vern doctor`, `bun run check`, `bun run test` and `bun run build`. Handle schema and data migrations separately.

## Database and deployment

SQLite is the local default. The registry scaffold accepts `--postgres`. To select PostgreSQL before first setup, change database and the sqlite plugin entry together, then sync. Provide DATABASE_URL, APP_URL and BETTER_AUTH_SECRET. For Compose also provide POSTGRES_PASSWORD and use host db inside the Compose network. Switching drivers does not migrate data.

Build and validate the generated Compose project with `docker compose config -q` and `docker compose build`. Run `docker compose run --rm gateway bun run setup` before `docker compose up -d`. Terminate TLS at a reverse proxy. SQLite uses one persistent volume. Test backup and recovery before deploying. The generic record API stores validated JSON, lists up to 200 rows, and exposes GET and POST at `/api/data/{tenant}/{service}` and PUT and DELETE with an appended record ID. New business rules and migrations belong in the application.

## Contribute

```sh
bun run format
moon run workspace:check workspace:test
bun run release:check
```

The package test requires tar, registry access and free localhost ports 3000 through 3006. It creates an isolated consumer, checks frozen installs and plugin changes, starts MCP over stdio and checks SSR, authorization, service failure, plugin installation and upgrades against a temporary registry. To include the browser test, install Chromium using `bunx playwright-core install chromium` and run `VERN_BROWSER_TEST=1 bun run release:check` with Node 24 available. Set VERN_CHROMIUM to use an existing Chromium executable. Set VERN_TEST_POSTGRES only to a disposable test database to repeat the authorization suite on PostgreSQL. The test writes data.

See [the SDK](packages/sdk/src/index.ts), [workspace planner](packages/core/src/index.ts), [runtime](packages/runtime/src/index.ts), [integration tests](tests/platform.test.ts) and [MIT license](LICENSE).
