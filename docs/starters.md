# Application starters

A starter copies source into a new project once. Your team owns the routes, data model, migrations, screens and business rules from then on. A framework upgrade updates packages and generated infrastructure. It does not reapply the starter. Port any later changes to the starter deliberately.

## Start locally

From this checkout, run either command with an empty destination. The first uses the bundled catalog. The second accepts your own starter directory.

```sh
bun run create:local ../my-erp erp --port 3200
bun run create:local ../my-shop --template ./packages/create-vern/starters/erp --port 3300
```

Inside the generated project run `bun src/demo.ts` once for a fresh SQLite demo, then `bun run start`. Use `bun run dev` to rebuild after edits. See [Purchasing ERP](erp.md) for the walkthrough. Keep the preview's vendor directory intact. You can develop and test the product in its own Git repository.

## Add a feature in the generated application

For example, replace the one-line export in the generated ERP's `src/application.ts` with this wrapper. It keeps the existing purchasing routes and adds a delivery method available to tenant members.

```ts
import type { Application } from "@vernjs/runtime"
import { business } from "./purchasing"

const application: Application = context => {
  const purchasing = business(context)
  return {
    ...purchasing,
    mount(router) {
      purchasing.mount(router)
      router.get("/:tenant/delivery", c => {
        const tenant = c.req.param("tenant")
        if (!c.get("identity").memberships.some(m => m.tenant === tenant))
          return c.json({ error: "Denied" }, 403)
        return c.json({ method: "Warehouse pickup" })
      })
    },
  }
}
export default application
```

In `apps/backoffice/index.tsx`, use `WorkspaceScreenProps` from `@vernjs/react` and fetch `/api/erp/${tenant}/delivery` for the current tenant. Screens listed in `application.screens` provide the custom workspace content. Keep shared components in your project or use `@vernjs/ui`. [The browser test](../scripts/erp-browser.ts) shows the full edit, runs sync and a simulated registry upgrade, checks the source files and verifies the feature after sign-in.

Update `application.models.delivery` in `vern.json` to `{"method":"string"}`. Keep permissions and workflows in that manifest aligned with your implementation. The MCP resource `vern://application` reads these declarations and entry points without importing the app. It does not infer a schema from TypeScript or enforce the declared permissions.

Run `bun run vern sync` to preview generated changes, then `bun run vern sync --apply`, `bun run check`, `bun run test` and `bun run build`. Run `bun run setup` when adding migrations. Use `bun run vern doctor --architecture` to check the workspace.

## Server contract

- The default [Application factory](../packages/runtime/src/application.ts) receives config and a store. Its Hono router is mounted at `/api/<namespace>`. Put `/:tenant` first on each route. The gateway checks identity, active tenant and tenant membership or platform organization management access. Check the specific action, organization unit and record in the handler. Platform administration alone should not grant access to private transactions.
- Use `@vernjs/database` for tenant transactions and table setup. Scope every query by tenant, including SQLite queries. PostgreSQL also uses row-level security on tables created by the helper. Supply your own schema changes through `migrate`.
- Use `scopedRoles` from `@vernjs/access` and `defineWorkflow` from `@vernjs/workflow` where appropriate. The application controls grants, transitions and validation.
- The optional `membership` hook handles role changes. Set `application.worker` and implement `drain` for queued events. Make `src/events.ts` safe for retries by tenant and event ID.

## Distribute your own starter

Copy the [ERP starter](../packages/create-vern/starters/erp) into a separate directory. Its [manifest](../packages/create-vern/starters/erp/starter.json) declares version 1, applications, roles, services, optional application metadata, dependencies and a file list. Store each listed path under `files/`. Include `src/application.ts` when declaring an application and `apps/<name>/index.tsx` for each custom screen.

The file list accepts README.md and TypeScript, TSX, CSS, JSON and Markdown under src, apps or services. Leave out symlinks, secrets, generated routes and reserved server files. Pin dependencies to exact versions. Use `"framework"` for supported Vern packages. Starter code runs as trusted application code with access to the server environment. Review the source and dependencies before installing.

For a registry starter, pack starter.json and files/ at the package root. Use a trusted registry that hosts the required packages. The preview has no public framework release. Run the following with a CLI available and replace the example package, version and integrity with reviewed values.

```sh
vern review @example/field-service --registry "$REGISTRY" --to "$VERSION"
vern init repairs --template @example/field-service --registry "$REGISTRY" --to "$VERSION" --trust "$INTEGRITY"
```

The integrity must match the reviewed tarball. The create-vern entry point also accepts `--template` and resolves bundled names such as `erp`. Its `--preset erp` alias keeps older creation commands working.

## Migrate a legacy vendored ERP

Stop the app, checkpoint the entire project and back up its database. For a legacy 1.2.1 vendored ERP, preview the migration from the new checkout. Review customized files if the command refuses to replace them.

```sh
bun run erp:adopt ../old-erp
bun run erp:adopt ../old-erp --apply
cd ../old-erp
bun run setup
bun run check
bun run test
bun run build
bun run vern doctor --architecture
```

Keep the existing database and credentials. Skip demo seeding. For subsequent framework updates follow the [upgrade instructions](../README.md).
