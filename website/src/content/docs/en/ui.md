---
title: Vern UI
---

Explore the components from `core` with `bun run playground`. Open the local URL printed by Vite. Change the brand color, corner radius and theme to preview the result.

## App screens

For the Warehouse app from the [services guide](/en/data/), edit `apps/warehouse/index.tsx`. Workspace supplies theme and navigation. Generated routes load the Vern UI stylesheet.

```tsx
import { Button, PageHeader } from "@vernjs/ui"

export default function Warehouse({ tenant }: { tenant: string }) {
  return (
    <PageHeader title={tenant}>
      <Button onClick={() => window.print()}>Print</Button>
    </PageHeader>
  )
}
```

## Tables and details

Use `DataTable` with a stable `getRowId`. The table filters, sorts and paginates supplied records in groups of ten in the browser. Row buttons open the detail panel. Keep secondary actions inside that panel to avoid nested buttons.

## Dashboard metrics

Add this fragment to the manifest that provides inventory. Only users with read permission can see its aggregate.

```json
{
  "metrics": [{
    "id": "inventory-total", "service": "inventory",
    "aggregate": "sum", "field": "stock", "warnBelow": 10,
    "label": { "id": "Total stok", "en": "Total stock" }
  }]
}
```
