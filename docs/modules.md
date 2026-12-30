# Tenant modules and business workflows

## Try expenses

Start from a generated SaaS workspace next to this checkout. Use two existing test accounts and keep any other roles you need when assigning them. Assign replaces all roles for the account in that organization.

```sh
mkdir -p plugins
cp ../core/examples/expenses.json plugins/
bun run vern add expenses
bun run vern add expenses --apply
bun run setup
bun src/server.ts assign owner@example.org acme owner claimant
bun src/server.ts assign reviewer@example.org acme reviewer
bun run vern doctor --architecture
bun run dev
```

Sign in to tenant admin as the owner. Open Modules and preview enabling expenses. Confirm the changes and select Expenses in the app switcher. Create a claim and open its row to submit it. Use the second account to approve or reject the request. Check Notifications, Audit history and Analytics. The total includes drafts and rejected claims. This demo uses floating point numbers for illustration. Use the ERP ledger for exact postings.

On existing projects, update the framework packages and run setup on a backed-up database before starting the new gateway or units. Older owner roles can receive the new permissions with `bun run vern grant owner --permissions modules:manage,audit:view --apply`. Review the permissions before assigning them.

## Installation and activation

Use exact capability names with @1 for provides, requires, optional and conflicts. A required provider must already be installed. An optional provider affects ordering only when installed. One declaration of a conflict is sufficient. Cycles include the path in the error. Removal reports direct and transitive required consumers. Use scope.services.available(plugin, name) before calling an optional service. Declare the corresponding runtime access separately.

A plugin without tenant policy stays global. Add the following fragment to make it opt-in for selected plans.

```json
{
  "tenant": { "defaultEnabled": false, "plans": ["pro", "enterprise"] },
  "requires": ["expenses@1"],
  "optional": ["messaging@1"],
  "conflicts": ["legacy-reports@1"]
}
```

The default plan is basic. An empty plans list allows every plan. A plugin requiring a tenant module must declare its own tenant policy. Only organization roles and apps are permitted in scoped modules. Activation includes required tenant modules. Disable consumers first. A downgrade retains saved selections so they can be restored when eligible. A disabled module loses its role contributions, destinations, data grants, runtime actions and metrics. Jobs and tool calls recheck current access. Static app assets and gateway processes stay installed. Setup and interval tasks run once per gateway and have no user scope. Never perform tenant operations through an unscoped timer.

Organization administrators with modules:manage can preview and apply module changes. Platform administrators with organizations:manage can open Subscriptions in global admin, enter a tenant slug, then preview and apply plan or status changes. This is a plan assignment system. It does not collect payment. ERP purchasing retains its own subscription rules.

The API uses the signed-in session and same-origin POST requests. GET /api/modules/{tenant} returns the catalog and revision. POST to the same path with one of these bodies to preview.

```json
{ "module": "expenses", "enabled": true }
```

```json
{ "plan": "enterprise", "status": "active" }
```

Repeat the input with apply set to true and the returned digest. The server recalculates the plan and compares the stored revision when writing. A conflict returns 409. Read the current state again before retrying. Active tenants can be suspended. Suspended tenants can resume or be archived. Archived tenants can return to suspended or be marked deleted. Deletion permanently disables the slug and retains data. Physical erasure requires separate operator action.

## Approval and audit

Set approval to true on a new service. Existing records require a creator and a starting state in vern_approvals before enabling this option. The creator can change drafts and rejected records with the corresponding CRUD grants. A different user with read and approve on the service reviews submitted records. Rejection and reopening require a reason. POST /api/approval/{tenant}/{service}/{key} with action, revision and optional reason. Read the latest revision through the record list. The server rejects stale writes.

Record mutations and approval transitions commit audit entries and subscribed deliveries atomically. Approval transitions also notify the creator. Tenant settings changes are audited. Use scope.audit.record(action, target, detail) for plugin-specific events and scope.notifications.send(message) for the current user's inbox. Avoid secrets in either. GET /api/audit/{tenant} requires audit:view or platform administration. GET /api/notifications/{tenant} reads the current user's inbox. POST an event ID in the event field to mark it read.

## Reliable delivery

Use scope.events.publish(name, data) to commit a namespaced event with one persisted job per subscriber. The synchronous emit API remains available for calls that must complete inline. Publishing separately from a record write creates two transactions. Subscribe directly to automatic record events when the mutation and delivery must commit together.

```json
{
  "runtime": {
    "actions": ["observe"],
    "subscriptions": ["records.created"],
    "access": { "events": ["records.created"], "database": ["claims:read"] }
  }
}
```

Register one ctx.events.on("records.created", "observe", handler) for this subscription. The handler receives the originating scope and a payload with event, name and data. For record changes, data contains service and key. Other suffixes include updated, deleted, submitted, approved, rejected and draft. A subscriber needs its own action grant on the originating user and declared read access to that record service. Make external side effects idempotent using the event ID and subscriber ID. Failed deliveries retry independently through vern_jobs. A revoked permission prevents delivery.

The gateway and ctx.http.fetch use a per-origin circuit breaker. Four consecutive server failures trigger a five-second cooldown and one recovery probe. Safe GET and HEAD calls without a body retry transient 502, 503 or 504 responses once unless Retry-After is supplied. The plugin helper accepts timeout in milliseconds and retries in a third argument. Direct fetch does not use this helper. Network permissions apply to both.

## Storage and analytics

VERN_STORAGE defaults to database. Set it to local with a dedicated persistent VERN_STORAGE_DIR or to s3 with VERN_S3_BUCKET, VERN_S3_ACCESS_KEY, VERN_S3_SECRET_KEY and optional VERN_S3_ENDPOINT and VERN_S3_REGION. Configure the gateway only. Changing drivers does not move existing data. Storage keys remain scoped to tenant, plugin and user with a 1 MiB limit. Keep local files outside public and source directories.

Declare metrics as in [expenses.json](../examples/expenses.json). Supported aggregates are count, sum, avg, min and max. Omit field for count. Other aggregates require a numeric field. Include an English label and optionally an Indonesian label. Set warnBelow for a low-value warning. Analytics uses all records in the selected tenant, requires read access and offers CSV export. The new navigation and dashboard use browser language with English fallback. Other application text retains its existing language.

## Architecture diagnostics

Use `bun run vern doctor --architecture` in generated projects to check JavaScript and TypeScript sources under services, apps and src. The check flags direct framework and persistence imports across layer boundaries, selected HTTP and domain violations, cross-service repository access and unbundled runtime imports. It uses static import scanning and source patterns. Dynamic aliases and indirect dependencies still require review.
