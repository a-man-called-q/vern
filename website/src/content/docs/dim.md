---
title: Impor Dim
---

Vern dapat mengubah model Dim menjadi deklarasi aplikasi dan layanan. Gunakan JSON hasil kompilasi untuk bekerja tanpa memasang Dim CLI.

## Impor model pembelian

Jalankan dari workspace di sebelah `core`. Periksa pratinjau sebelum menambahkan `--apply`.

```sh
bun run vern generate module ../core/examples/purchasing/model.json
bun run vern generate module ../core/examples/purchasing/model.json --apply
bun run vern generate role buyer --permissions purchasing:open,purchases:read,purchases:create --apply
bun run vern doctor
```

Untuk file `.dim`, sediakan `dim.config` di sebelah file utama dan pastikan perintah `dim parse` tersedia.

## Pemetaan tipe

| Dim | Vern |
| --- | --- |
| `string` | `string` |
| `float` | `number` |
| `bool` | `boolean` |

Tiap container layanan harus memiliki satu record berisi kolom wajib. Hanya relasi `call` langsung dari aplikasi ke layanan yang membentuk tautan. Tipe opsional, daftar, UUID dan desimal presisi ditolak.

## Setelah impor

Impor ulang model identik mempertahankan source developer. Menghapus container dari model tidak menghapus deklarasi workspace. Edit `vern.json` lalu gunakan `sync` untuk meninjau perubahan berikutnya.
