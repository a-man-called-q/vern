---
title: Purchasing ERP
---

The `erp` starter adds purchasing, receiving, stock, journal and audit workflows. Backoffice and global admin run alongside a gateway and an event worker.

Edit purchasing rules in `src/purchasing/` and screens in `apps/` in your generated project. Framework upgrades preserve those files.

## Create a local demo

Run from `core` with an empty destination. Use the seeder only on a new demo SQLite database.

```sh
bun install --frozen-lockfile
bun run create:local ../my-erp erp --port 3200
cd ../my-erp
bun src/demo.ts
bun run start
```

The seeder creates two organizations and six test accounts. Read the local credentials in `.env.demo.json` and keep them private.

## Try a purchase

Open [Backoffice](http://localhost:3200/apps/backoffice/?tenant=acme) as the buyer. Create and submit a purchase for a supplier and SKU. Use separate accounts for approval and receiving. Compare stock movements with audit history.

## Diagnose access

Check the active organization, warehouse assignments and role permissions. ERP purchasing has separate plan controls in [Global admin](http://localhost:3200/apps/global-admin/). A Dim import yields generic CRUD without this preset's purchasing rules.
