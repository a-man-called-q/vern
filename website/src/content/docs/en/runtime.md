---
title: Runtime SDK
---

The gateway starts each runtime plugin in a separate Deno process. Register handlers in `setup`. The host calls `start` after registration and `stop` in reverse order on graceful shutdown.

## Your first endpoint

Save this manifest as `plugins/greeting.json` and the TypeScript entry as `src/plugins/greeting.ts`.

```json
{
  "id": "greeting", "version": "1.0.0", "sdk": 1,
  "description": "Tenant greeting",
  "runtime": { "actions": ["hello"] },
  "roles": {
    "greeter": {
      "scope": "organization",
      "permissions": ["greeting:run-hello"]
    }
  }
}
```

```ts
import { defineRuntimePlugin } from "@vernjs/sdk"

export default defineRuntimePlugin({
  id: "greeting",
  setup(ctx) {
    ctx.route("GET", "/hello", {
      action: "hello",
      handler(scope) {
        return Response.json({ tenant: scope.tenant, user: scope.user.id })
      },
    })
  },
})
```

Run `bun run vern add greeting --apply`, assign the `greeter` role and restart the gateway. Open `/api/plugins/acme/greeting/hello` in an authenticated session.

## Handler APIs

| API | Purpose |
| --- | --- |
| `scope.db` | Read and write records with service grants |
| `scope.services.available` | Check optional services before calling |
| `scope.tools.list` | Discover authorized tools |
| `scope.storage` | Persist per tenant, plugin and user |
| `ctx.http.fetch` | HTTP with timeouts and circuit breaking |

## Jobs and events

Await `scope.jobs.enqueue(name, data)` for the committed ID. Workers recheck permissions and make up to three attempts. Use `scope.jobId` to deduplicate side effects.

`scope.events.emit` waits for inline listeners. `scope.events.publish` creates a separate job per receiver in `runtime.subscriptions`. Subscribe to `records.created` for deliveries committed with a record write.

## Access boundaries

Declare database grants, network URL variable names, services, events and tools in `runtime.access`. The process receives no cookies. Tenants share the plugin process, so keep user data in scoped storage.
