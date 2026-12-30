# Purchasing ERP

The `erp` starter is a reference application for purchasing and receiving. It uses Vern authentication, tenant memberships and two TanStack Start apps. Hono processes ERP commands in the gateway. A worker handles committed events. Each application and the worker run in their own process.

## Try it locally

From the repository root with the pinned toolchain installed, choose an empty destination.

```sh
bun install --frozen-lockfile
bun run create:local ../my-erp erp --port 3200
cd ../my-erp
bun src/demo.ts
bun run start
```

Use [Backoffice](http://localhost:3200/apps/backoffice/?tenant=acme) for operations and [Global admin](http://localhost:3200/apps/global-admin/) for plan administration. The optional demo command seeds a fresh local SQLite project once. Credentials are in `.env.demo.json` with mode 0600. Keep that file private. Never run the seeder on a customer database.

Owners start on Overview. Open a warehouse to see its stock or an activity row for the event details. Operators with actionable orders start with a filtered queue. Use Show all to return to the full authorized list.

In Global admin, find an organization, choose View subscription and review the current plan. Choose a new plan and review changes before applying. Suspend access has its own confirmation. Internally the legacy ERP stores suspension as a plan value. Only platform managers can list organizations or read a subscription. The directory includes organizations with a membership or a platform settings row.

### Test a purchase across accounts

Sign out before switching accounts, or use separate browser profiles. Refresh a page to see changes made by another user. The demo starts without purchase orders.

| Account | Task |
| --- | --- |
| buyer@example.org | In Acme, create an order for warehouse central. Use a test supplier and SKU, quantity 20 and unit price 300000. Open the row and submit it. |
| manager@example.org | Open the order and approve it. Switch to Beta to verify that its orders are separate and the same user has viewer access there. |
| finance@example.org | Give the second approval. The sample total of Rp 6,000,000 exceeds the Acme threshold of Rp 5,000,000. |
| warehouse@example.org | Receive the goods. Verify 20 units in Stock. This user has no cost permission. |
| finance@example.org | Record the invoice and then record payment. Inspect the three entries in Journal. These actions record business events without transferring money. |
| owner@example.org | Inspect Audit, organization units, assignments and approval settings. |
| admin@example.org | Use Global admin to change the organization plan. Platform membership alone grants no order access. |

## Set up a clean organization

Skip the seeder. Create separate operator accounts with `NEW_PASSWORD` supplied through a secure environment for each invocation of `bun src/server.ts account EMAIL`. Unset it after creation. Grant initial access from the generated project.

```sh
bun src/server.ts assign admin@example.org platform admin
bun src/server.ts assign owner@example.org acme owner
bun src/server.ts invite buyer@example.org acme employee
```

1. In Global admin, enable the business plan for acme. New organizations start suspended.
2. Sign in as the owner. Add a company, a branch in the company, an optional department in the branch, and a warehouse under the branch or department. Use lowercase IDs unique within the tenant.
3. Give staff their one-time codes privately. After account creation, use Membership for base organization roles and Access for scoped roles. Owners have full business permissions within the tenant. Only trusted administrators should have membership management access because they can grant ownership.
4. Save role definitions with explicit permissions. Saving an existing ID replaces its permissions and approval limit for every current assignee. Assign one or more roles to a member at a unit. Clearing the selection revokes that unit's direct grants. Inherited grants still apply. Removing base membership with `bun src/server.ts assign EMAIL TENANT` also removes scoped assignments.
5. Use Organization to set the threshold for a second approval. Zero selects single approval. Approval limits are evaluated on the role granting that approval. Another role with a higher limit cannot raise it.

| Example role | Permissions |
| --- | --- |
| Buyer | read, cost, create, submit |
| Manager | read, cost, approve, inventory |
| Finance | read, cost, finance, invoice, pay, ledger, audit |
| Receiver | read, receive, inventory |

Permissions accumulate down the organization tree. Audit for scoped users covers order events in their authorized warehouses. Only owners receive raw command detail. The creator cannot approve or record payment. The first approver cannot act as the second approver. Rejected orders can return to draft for editing and resubmission by the creator.

## Transactions and extensions

The [starter](../packages/create-vern/starters/erp/files/src/purchasing) owns command schemas, authorization, transitions, amounts, SQL tables and screens. Edit the generated copy under `src/purchasing/`. See [Starters](starters.md) for the public APIs and the legacy migration. ERP commands use `GET /api/erp/{tenant}` for the authorized view and `POST /api/erp/{tenant}` for writes. Include the session cookie, matching Origin and a unique Idempotency-Key. Reuse the same key only for an exact retry. Transitions require the current order ID and revision. Stale revisions and conflicting key reuse return 409.

The operations plan covers purchases through receipt and stock. Business also enables invoicing, payment recording and journal visibility. Suspension blocks new ERP requests. Receipt debits Inventory and credits Goods received. Invoice debits Goods received and credits Accounts payable. Payment debits Accounts payable and credits Cash. Prices are integer IDR. One order contains one SKU and one full receipt.

Each successful command writes audit and outbox records within its transaction. The worker polls every three seconds and handles up to 100 events per tenant per batch. Edit `src/events.ts` to consume typed events. Handlers run inside the batch transaction. Keep them short and deduplicate by tenant and event ID. Failure retries the batch and can delay later events for that tenant. Avoid reentering the same database transaction or making irreversible external calls from this handler. Start a separate worker with `bun .vern/run.ts worker` when running units individually. Both `bun run start` and Compose already include it.

## Deployment and verification

Use PostgreSQL for a shared deployment. Generate a project with `bun run create:app my-erp --preset erp --postgres` when registry packages are available. For local development with vendored packages, generate the SQLite project without demo data, switch both the driver and plugin to postgres, run `bun run vern sync --apply`, set DATABASE_URL, APP_URL and BETTER_AUTH_SECRET, then run `bun run setup` against an empty database. This does not transfer data from SQLite.

Use a dedicated non-superuser PostgreSQL role without BYPASSRLS. Grant schema creation privileges for setup. RLS applies to the ERP tables. The runtime sets the tenant inside each transaction. Better Auth and base memberships use separate application checks. Keep direct database access restricted. Validate backups, migration procedures, access policies and workload limits before deploying.

Run `bun run test` with VERN_TEST_POSTGRES set to a disposable database for both drivers. With Node 24 and Chromium installed, `bun run erp:browser` builds an isolated project and exercises the user flows. Set VERN_CHROMIUM to point at an existing Chromium executable if necessary.

This reference covers procurement only. It does not implement bank settlement, subscription collection, tax calculation, multi-currency, partial receipts, returns, sales, payroll or statutory financial statements. The workspace view loads visible records together. Add server-side pagination and workload testing before using large datasets.
