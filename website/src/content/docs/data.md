---
title: Layanan & data
---

Buat layanan inventaris dengan dua kolom wajib. Jalankan perintah berikut dari proyek SaaS yang sudah memiliki akun pemilik.

## Buat layanan

```sh
bun run vern generate service inventory --fields sku:string,stock:number --apply
bun run vern generate app warehouse --links inventory --apply
bun run vern generate role stockist --permissions warehouse:open,inventory:read,inventory:create --apply
bun src/server.ts assign owner@example.org acme owner stockist
bun run dev
```

Buka **Acme / Warehouse** dan buat satu barang. Pilihan tipe kolom adalah `string`, `number` dan `boolean`. Kolom tambahan ditolak.

## Validasi sebelum menyimpan

Ubah `services/inventory/index.ts` dan mulai ulang proses layanan. Vern memvalidasi input dan hasil validator terhadap skema.

```ts
export default function validate(data: Readonly<Record<string, unknown>>) {
  if (typeof data.stock !== "number" || data.stock < 0) {
    throw Error("Stock must be non-negative")
  }
  return data
}
```

## Baca data tenant

Jalankan dari aplikasi yang sudah login. Daftar berisi maksimal 200 baris terbaru dengan `id` dan `data`.

```js
const response = await fetch("/api/data/acme/inventory")
if (response.ok) console.table(await response.json())
```

Untuk transaksi dengan persetujuan, lihat [alur kerja](/workflows/).
