---
title: Vern UI
---

Coba komponen dari folder `core` dengan `bun run playground`. Buka URL lokal yang dicetak Vite. Ubah warna merek, radius sudut, dan tema untuk melihat hasilnya.

## Layar aplikasi

Untuk aplikasi Warehouse dari [panduan layanan](/data/), ubah `apps/warehouse/index.tsx`. Workspace menyediakan tema dan navigasi. Route hasil generator memuat CSS Vern UI.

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

## Tabel dan detail

Gunakan `DataTable` dengan `getRowId` yang stabil. Tabel memfilter, mengurutkan, dan membagi data per sepuluh baris di browser. Tombol per baris membuka panel detail. Letakkan aksi lanjutan di dalam panel untuk menghindari tombol bersarang.

## Metrik dashboard

Tambahkan fragmen berikut ke manifest yang memiliki layanan inventaris. Hanya pengguna dengan izin baca yang dapat melihat nilai agregat.

```json
{
  "metrics": [{
    "id": "inventory-total", "service": "inventory",
    "aggregate": "sum", "field": "stock", "warnBelow": 10,
    "label": { "id": "Total stok", "en": "Total stock" }
  }]
}
```
