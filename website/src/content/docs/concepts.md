---
title: Konsep dasar
---

Vern memisahkan aplikasi web, layanan data, dan proses gateway. Semuanya dapat diakses dari satu origin. Preset `saas` menjalankan lima proses Bun di bawah satu supervisor.

## Alur permintaan

| Port awal | Proses | Tugas |
| --- | --- | --- |
| 3000 | Gateway | Sesi, undangan, keanggotaan, plugin |
| 3001 | Global admin | Pengaturan platform |
| 3002 | Portal | Tampilan organisasi |
| 3003 | Tenant admin | Operasional organisasi |
| 3004 | Orders | Validasi dan penyimpanan pesanan |

Gateway meneruskan permintaan data ke layanan Hono. Layanan memeriksa sesi dan izin tenant saat ini. Setiap aplikasi memiliki build TanStack Start sendiri. Lihat `.vern/processes.json` untuk port setelah menambahkan modul.

## Pilih preset

Gunakan `minimal` untuk identitas saja, `api` untuk API pesanan, `internal` untuk menambahkan admin tenant, `saas` untuk portal dan admin platform, atau [ERP](/erp/) untuk alur pembelian.

## File yang diedit

Ubah deklarasi di `vern.json`. Simpan logika di `services/<id>/index.ts`, layar di `apps/<id>/index.tsx` dan plugin di `src/plugins/`. Gunakan `bun run vern sync` untuk meninjau dampak perubahan. Commit `.vern/state.json` bersama hasil yang disetujui. Hindari mengedit file hasil generator di `.vern`.
