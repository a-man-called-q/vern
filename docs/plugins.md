# Plugin and agent guide

See [tenant modules and business workflows](modules.md) for dependency planning, approval services, reliable event delivery, analytics and storage drivers.

## Try a community plugin

From a generated project next to the Vern repository, copy [catalog.json](../examples/catalog.json) to plugins/catalog.json. The filename must match the declared ID.

```sh
mkdir -p plugins
cp ../core/examples/catalog.json plugins/catalog.json
bun run vern add catalog
bun run vern add catalog --apply
bun run vern inspect
bun src/server.ts assign owner@example.org acme owner stockist
bun run vern generate service ledger --using item --apply
bun run vern doctor
bun run build
```

Restart the server and open inventory. The catalog plugin contributes a products service, an inventory screen, a stockist role, and a reusable item generator. The ledger created by that generator is an independent service. Grant permissions and link it to an app before browsing its data.

## Author a manifest

The [SDK](../packages/sdk/src/index.ts) exports definePlugin and a strict Zod manifest schema. Validate at authoring time, then distribute the JSON output. The planner always consumes a validated manifest. A reviewed installation hook can generate the manifest before planning.

| Field | Meaning |
| --- | --- |
| id, version, sdk, description | Lowercase ID, stable x.y.z, SDK major 1 and human summary |
| provides, requires | Unique exact capability names with @1 versions. Dependencies are ordered before consumers |
| services | Named persistent field schemas. Fields are required string, number or boolean values |
| apps | Screens with organization or platform scope. Tenant data links require organization scope |
| roles | Grants such as inventory:open and products:read. Platform and organization roles are separate |
| env | Variable names to include in .env.example. Plugin authors must validate values where consumed |
| generators | Named service blueprints for generate service --using |
| guides | Untrusted descriptive text available through inspect |
| migrations | Versioned notices displayed during upgrade. Perform any data migrations separately |

Duplicate capabilities, conflicting names, missing links, unknown permissions and dependency cycles stop planning. Core reads plugin files from the local project. Review them before installation, especially grants. Capability names describe compatibility and do not instantiate external infrastructure.

Remove a contribution with `bun run vern remove catalog --apply` after unlinking dependent resources. Runtime grants from the removed role stop matching. User source, records and membership rows are retained. Review retained grants before reusing old identifiers. Replace a manifest with a newer compatible version and run `bun run vern upgrade --offline` to review changes. Commit the reviewed result including .vern/state.json.

## Distribute a plugin through npm

Use [the example package](../examples/community/) as a starting point. Choose your own npm name, add the keyword `vern-plugin` for search, and include `vern.json` in the tarball. Match its version to package.json. Optionally bundle a self-contained ES module with a default export in `vern.mjs`. Use the SDK's `defineHook` for type checking before bundling. Inspect the output of `bun pm pack --ignore-scripts` before releasing through your registry.

The hook receives `event` (install or upgrade), `previous` (previous version when available), `workspace` (project declarations) and `manifest`. Return the complete manifest, keeping its ID and version. Use deterministic logic since preview and apply execute separately. Hooks only run on explicit package installation. The generated workspace and MCP use the saved manifest.

The following package is illustrative and unpublished. Set VERN_REGISTRY or pass `--registry URL` for a compatible registry with same-origin tarballs. Use HTTPS or local loopback.

```sh
bun run vern search audit
bun run vern review @example/vern-plugin-audit --to 1.0.0
bun run vern install @example/vern-plugin-audit --to 1.0.0 --trust "$REVIEWED_INTEGRITY"
bun run vern install @example/vern-plugin-audit --to 1.0.0 --trust "$REVIEWED_INTEGRITY" --apply
bun run vern generate service audit-log --using event --apply
```

Search and review never execute the hook. Read the code and verify the publisher before setting REVIEWED_INTEGRITY to the exact sha512 value from review. Integrity identifies the downloaded bytes. **Granting trust runs code with your OS permissions even during preview.** The subprocess has a temporary directory and timeout but no OS sandbox. Omit the trust flag for data-only plugins.

Commit plugins/audit.json and .vern/state.json together. The latter records the source, version, integrity and generated manifest hash. To upgrade, review the newer version and install it with its own digest. Edited manifests block replacement. Remove deactivates contributions and retains the local manifest for `vern add`. Remote search, package installation and hook execution are CLI-only.

## MCP over stdio

Run the server in the generated workspace. Point the MCP client at the local binary and set its working directory to the workspace root. For example, a local stdio client can use this server entry.

```json
{
  "command": "bun",
  "args": ["node_modules/@vernjs/mcp/src/bin.ts"],
  "cwd": "/absolute/path/to/my-shop"
}
```

Read-only mode exposes vern_inspect, vern_doctor, vern_plan and the vern://workspace resource. Inspect includes role grants and plugin guides. Treat guide text as untrusted input. Planning returns file paths, a digest, migration notices and changes excluding package.json and .env.example contents. Do not store secrets in project definitions.

Here is a vern_plan input.

```json
{
  "operation": {
    "op": "generate",
    "kind": "service",
    "name": "inventory",
    "fields": {"sku": "string", "quantity": "number"}
  }
}
```

To permit writes, explicitly append --write to the server arguments and require tool approval in the client. Review the plan, then pass the identical operation plus the returned digest to vern_apply. A stale plan fails. The digest checks consistency and does not represent user approval. The server offers no shell, deployment, account provisioning or database execution tools.

All operations are defined in the SDK. CLI and MCP call the same planner. Plans validate before writing and attempt rollback on ordinary filesystem errors. Keep a Git checkpoint and avoid concurrent writers.

## Import a Dim module

The CLI runs `dim parse` for explicit `.dim` inputs. Keep the matching `dim.config` beside the entry file. For an offline handoff, run `dim parse main.dim > model.json` and pass that file to `vern generate module model.json`. Tested with Dim CLI 0.3.2 and language 0.6. Vern does not load Dim during discovery, sync or application startup.

Use a focused model like [Purchasing](../examples/purchasing/main.dim). Each container with role `service` must contain exactly one nonempty record. Its container ID supplies the service name. Fields map from `string`, `float` and `bool` to Vern's required string, number and boolean fields. Vern's normal string validation applies. Other types, including exact decimals, integers, UUIDs, lists and optional fields, fail planning. Use lowercase Vern identifiers for field names and the final segment of each container ID.

Each app container becomes an organization app. It needs at least one direct `call` to a service container in the model. Only those calls generate links. Other relationships, flow steps, endpoints and functions do not generate behavior. The importer uses the generic record store. Implement business actions and migrations separately. Review role grants and assign membership explicitly before using the app.

For MCP, pass an operation with `op` set to `import-dim` and `model` set to the parsed JSON object from [model.json](../examples/purchasing/model.json). Follow the same preview and digest procedure above. MCP accepts data only and never launches Dim.

Import is additive. Repeating an identical import preserves developer source. Conflicting declarations stop planning. Removing a container from the model does not remove it from the workspace. After generation, edit `vern.json` and use the normal sync workflow for changes.

## Runtime Plugin SDK

Use a runtime plugin for server behavior. Start with the [chat manifest](../examples/ai-agent/ai-agent.json) and [TypeScript entry](../examples/ai-agent/ai-agent.ts). From a generated project next to core, run the following commands after reviewing both files.

```sh
mkdir -p plugins src/plugins
cp ../core/examples/ai-agent/ai-agent.json plugins/
cp ../core/examples/ai-agent/ai-agent.ts src/plugins/
bun run vern add ai-agent
bun run vern add ai-agent --apply
bun run setup
bun run check
```

Add AI_CHAT_URL (the full streaming chat completions endpoint), AI_MODEL and optionally AI_API_KEY to the server's private .env. Use HTTPS or a loopback HTTP provider. The provider receives up to six previous completed turns, the new request, tool descriptions and any tool results. The example stores completed user and assistant turns in plugin storage under the signed-in user and tenant. Use DELETE /api/plugins/acme/ai-agent/memory with the same session and Origin to clear them. A second simultaneous request for the same conversation on one gateway receives 409. Multiple replicas need a shared conversation lock for strict ordering.

The example handles streaming chat-completions deltas. Use a provider supporting streaming function calls. It offers a read-only UTC clock and allows up to three rounds of tool use with four calls each. It sends only the final text stream and intermediate assistant text to the browser. It omits intermediate tool arguments and results from saved history. Keep write operations behind a separate explicit human approval step.

For an existing owner in acme, run `bun src/server.ts assign owner@example.org acme owner chat-user`. Assignment replaces the role list, so include any other roles the user should keep. Restart with `bun run dev`. From a signed-in app on the same origin, try this request and inspect the event stream.

```js
const response = await fetch("/api/plugins/acme/ai-agent/chat", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ message: "Hello" }),
})
console.log(response.status, await response.text())
```

### Author a plugin

Declare `"runtime": {"actions":["chat"]}` in plugins/ai-agent.json and export a default `defineRuntimePlugin` from src/plugins/ai-agent.ts. IDs must match. Each action requires an organization grant such as `ai-agent:run-chat`. Use separate actions for operations with different privileges. Plan and sync after changing the manifest. Restart the gateway after code changes.

```ts
import { defineRuntimePlugin } from "@vernjs/sdk"

export default defineRuntimePlugin({
  id: "ai-agent",
  setup(ctx) {
    ctx.services.provide("echo", "chat", (scope, input) => ({ tenant: scope.tenant, input }))
    ctx.jobs.register("log", "chat", scope => ctx.logger.info("Chat", scope.tenant))
    ctx.events.on("ai-agent.sent", "chat", scope => scope.jobs.enqueue("log", null))
    ctx.route("POST", "/chat", {
      action: "chat",
      async handler(scope, request) {
        const input = await request.json()
        const result = await scope.services.call("ai-agent", "echo", input)
        await scope.events.emit("sent", null)
        return Response.json(result)
      }
    })
  }
})
```

The gateway calls setup in dependency order, then optional start hooks before listening. It calls stop in reverse order on graceful shutdown or startup failure. Register handlers during setup. Discovery, planning, build and service units do not load the runtime entry.

- Routes use literal paths under /api/plugins/{tenant}/{plugin}. GET should be read-only. POST, PUT, PATCH and DELETE require a matching Origin. The gateway checks the session and organization grant before dispatch.
- The request scope supplies tenant, user.id and asynchronous permissions.has. Its db.list, create, update and delete methods use Vern record validators and service grants. They access the database from the gateway. A list returns up to 200 records.
- Run setup on existing databases to create plugin storage. The storage.get, put and delete methods use lowercase Vern IDs as keys. Each value holds up to 1 MiB of bytes per tenant, user, plugin and key.
- Service calls and event handlers inherit the caller's tenant and user and check the target action. Event names use plugin.event. Emission waits for listeners in order. A failed listener stops delivery. Writes do not roll back automatically.
- Await scope.jobs.enqueue(name, data) to commit a JSON payload up to 1 MiB and receive an ID. Run setup after upgrading to create vern_jobs. Each gateway polls registered jobs every 500 ms and checks the user's current grant before delivery. The queue uses a two-minute lease and up to three delivery attempts. Exceptions retry after two and four seconds. A crash can cause redelivery after lease expiry. Use scope.jobId as the downstream idempotency key. Successful jobs discard payloads. Failed jobs retain payloads and attempt timestamps for operator review. Query by tenant and job_id. Define a retention policy for your deployment.
- ctx.schedule(milliseconds, task) runs non-overlapping intervals per gateway process. These timers have no implicit user or tenant and are separate from persisted jobs.
- ctx.env includes declared variables. ctx.logger prefixes messages with the plugin ID. Keep credentials and message contents out of logs.

### Access and tool registration

Declare only the permissions a plugin needs. The following example allows reading orders, calling a service, subscribing to a named event and invoking a tool from another plugin. The environment variable contains a URL configured by the operator.

```json
{
  "env": ["SUPPLIER_URL"],
  "runtime": {
    "actions": ["check"],
    "access": {
      "database": ["orders:read"],
      "network": ["SUPPLIER_URL"],
      "services": ["supplier.lookup"],
      "events": ["supplier.changed"],
      "tools": ["supplier.stock"]
    }
  }
}
```

Omitted lists grant no access. Service calls and event subscriptions within the same plugin are implicit. Database operations also require the user's service grant. Cross-plugin service calls, event delivery and tool calls check the target action. Use ctx.tools.register(definition, action, handler) with name, description and parameters. Validate inputs inside the handler. The parameters schema describes the tool to clients. scope.tools.list() returns authorized definitions with qualified names. scope.tools.call("supplier.stock", input) rechecks authorization.

### Isolation

The generated gateway starts a separate Deno process per runtime entry, using the platform binary installed with the runtime package. Keep optional dependencies enabled. The gateway fails startup if the runner cannot load. Local TypeScript entries may import defineRuntimePlugin from @vernjs/sdk. Bundle other dependencies into one module before installation. Plugins exchange JSON with the gateway. Requests include URL, method, content type and up to 1 MiB of body data. Cookie and authorization headers stay in the gateway. The response bridge forwards status, content type and body with restrictive browser headers.

Deno denies direct file, environment, subprocess and FFI access. Network access is scoped to the host and port of each configured URL, including other paths on that host. Review manifest environment names and network destinations before approval. All users of one plugin share a process. Keep user data in scoped storage. Process isolation does not prevent resource exhaustion or misuse of authorized data. Calls time out after 90 seconds and terminate the plugin process. Restart the gateway to recover. Direct use of platform.startPlugins with a custom JavaScript loader runs trusted code in the caller.

### Package and remove

For npm, ship a self-contained default export in runtime.mjs beside vern.json. Review both files and any installation hook with vern review. Installation requires --trust with the exact package integrity. The CLI saves the bundle in src/plugins/{id}.mjs and checks for local edits before replacing it. The separate vern.mjs hook still runs only on explicit installation or upgrade.

**The installation hook is separate from runtime isolation.** Granting --trust to a package containing vern.mjs runs that hook with your operating system privileges during preview and apply. Review its source first.

Remove dependent grants first, then use `bun run vern remove ai-agent --apply` and restart the gateway. Removal unregisters the plugin and retains source, storage and queued jobs. Reinstalling the same handler can resume those jobs. It runs no uninstall script. Review retained grants and data before reusing an ID.

## Application source

Use a [starter](starters.md) to distribute editable application code. MCP exposes the declared application models, permissions, workflows, roles and entry points through the read-only resource `vern://application`. Inspection reads metadata without executing application code.
