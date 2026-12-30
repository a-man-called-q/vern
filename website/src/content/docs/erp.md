---
title: ERP pembelian
---

Starter `erp` menambahkan alur pembelian, penerimaan, persediaan, jurnal dan audit. Aplikasi backoffice dan global admin berjalan bersama gateway dan worker event.

Ubah aturan pembelian di `src/purchasing/` dan tampilan di `apps/` dalam project hasil generate. Upgrade Vern mempertahankan file tersebut.

## Buat demo lokal

Jalankan dari folder `core` dengan tujuan kosong. Seeder hanya untuk database SQLite demo baru.

```sh
bun install --frozen-lockfile
bun run create:local ../my-erp erp --port 3200
cd ../my-erp
bun src/demo.ts
bun run start
```

Seeder membuat dua organisasi dan enam akun uji. Baca kredensial lokal di `.env.demo.json` dan jaga kerahasiaannya.

## Coba alur pembelian

Buka [Backoffice](http://localhost:3200/apps/backoffice/?tenant=acme) sebagai pembeli. Buat pesanan untuk pemasok dan SKU, lalu ajukan. Gunakan akun terpisah untuk persetujuan dan penerimaan. Bandingkan pergerakan stok dengan catatan audit.

## Periksa akses

Periksa organisasi aktif, penugasan gudang dan izin peran. Paket pembelian ERP memiliki pengaturan tersendiri di [Global admin](http://localhost:3200/apps/global-admin/). Impor Dim menghasilkan CRUD generik tanpa aturan pembelian preset ini.
