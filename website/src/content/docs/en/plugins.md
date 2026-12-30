---
title: Plugin development
---

Start with a JSON manifest. The planner reads declarations as data without executing plugin code. Add the [Runtime SDK](/en/runtime/) for server logic and endpoints.

## Create a manifest

Save this as `plugins/catalog.json` in a SaaS project. The file name must match the plugin ID.

```json
{
  "id": "catalog",
  "version": "1.0.0",
  "sdk": 1,
  "description": "Product catalog",
  "provides": ["catalog@1"],
  "requires": ["storage.records@1"],
  "services": { "products": { "fields": { "name": "string" } } },
  "apps": { "inventory": { "scope": "organization", "links": ["products"] } },
  "roles": {
    "stockist": {
      "scope": "organization",
      "permissions": ["inventory:open", "products:read", "products:create"]
    }
  }
}
```

## Install and test

```sh
bun run vern add catalog
bun run vern add catalog --apply
bun src/server.ts assign owner@example.org acme owner stockist
bun run vern doctor --architecture
bun run dev
```

Open **Acme / Inventory** and create a product. If the project already uses the name `inventory`, pick a unique ID and update the `open` permission.

## Dependencies and conflicts

A `requires` entry needs an installed provider. An `optional` entry affects ordering when available. A `conflicts` entry rejects incompatible combinations. Use versioned capabilities such as `catalog@1`.

## npm distribution

Include `vern.json` and, if needed, a self-contained `runtime.mjs`. Run `bun run vern review PACKAGE --to VERSION` before installing.

:::caution
A trusted `vern.mjs` installation hook runs with OS privileges even during preview. Review each release and its integrity before granting `--trust`.
:::
