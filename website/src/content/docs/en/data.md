---
title: Services & data
---

Create an inventory service with two required fields. Run the following in a SaaS project with an existing owner.

## Create a service

```sh
bun run vern generate service inventory --fields sku:string,stock:number --apply
bun run vern generate app warehouse --links inventory --apply
bun run vern generate role stockist --permissions warehouse:open,inventory:read,inventory:create --apply
bun src/server.ts assign owner@example.org acme owner stockist
bun run dev
```

Open **Acme / Warehouse** and create an item. Supported field types are `string`, `number` and `boolean`. Unexpected fields are rejected.

## Validate before saving

Edit `services/inventory/index.ts` and restart the service process. Vern checks both the input and validator output against the schema.

```ts
export default function validate(data: Readonly<Record<string, unknown>>) {
  if (typeof data.stock !== "number" || data.stock < 0) {
    throw Error("Stock must be non-negative")
  }
  return data
}
```

## Read tenant data

Run this inside the signed-in app. The list contains up to 200 recent rows with `id` and `data`.

```js
const response = await fetch("/api/data/acme/inventory")
if (response.ok) console.table(await response.json())
```

For records requiring approval, see [workflows](/en/workflows/).
