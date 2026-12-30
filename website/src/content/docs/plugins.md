---
title: Pengembangan plugin
---

Plugin dimulai dari manifest JSON. Perencana membaca deklarasi sebagai data tanpa menjalankan kode plugin. Tambahkan [Runtime SDK](/runtime/) jika perlu endpoint atau logika server.

## Buat manifest

Simpan sebagai `plugins/catalog.json` di proyek SaaS. Nama file harus cocok dengan ID plugin.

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

## Pasang dan uji

```sh
bun run vern add catalog
bun run vern add catalog --apply
bun src/server.ts assign owner@example.org acme owner stockist
bun run vern doctor --architecture
bun run dev
```

Buka **Acme / Inventory** dan buat produk. Jika proyek sudah memakai nama `inventory`, gunakan nama unik dan sesuaikan izin `open`.

## Dependensi dan konflik

`requires` membutuhkan penyedia yang sudah terpasang. `optional` memengaruhi urutan jika penyedia tersedia. `conflicts` menolak kombinasi yang tidak cocok. Gunakan nama kapabilitas berversi seperti `catalog@1`.

## Distribusi npm

Sertakan `vern.json`, dan bila perlu bundle `runtime.mjs`. Periksa `bun run vern review PACKAGE --to VERSION` sebelum memakai `install`.

:::caution
Hook instalasi `vern.mjs` yang diberi `--trust` dapat menjalankan kode dengan hak akses OS bahkan saat pratinjau. Periksa setiap versi dan nilai integrity.
:::
