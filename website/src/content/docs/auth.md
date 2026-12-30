---
title: Autentikasi & izin
---

Vern memakai Better Auth untuk sesi dan membaca ulang keanggotaan saat permintaan masuk. Satu email dapat memiliki beberapa peran di organisasi berbeda.

## Undangan dan peran

```sh
bun src/server.ts invite owner@example.org acme owner
# After accepting the invitation
bun src/server.ts assign owner@example.org beta viewer
bun src/server.ts assign owner@example.org acme owner operator
bun src/server.ts assign owner@example.org platform admin
```

Undangan berlaku satu hari dan hanya bisa dipakai sekali. `assign` mengganti seluruh daftar peran pada lingkup yang dipilih. Untuk mencabut akses Beta, jalankan `bun src/server.ts assign owner@example.org beta` tanpa nama peran.

## Batas izin

- `organizations:manage` mengatur platform. Akses data tenant tetap membutuhkan keanggotaan organisasi.
- `members:manage` mengatur peran anggota. `modules:manage` mengatur aktivasi modul.
- `orders:read` mengizinkan pembacaan pesanan. `orders:create` mengizinkan pembuatan pesanan.
- `ai-agent:run-chat` mengizinkan aksi chat plugin ketika modul aktif.

Periksa `GET /api/me` dengan sesi aktif untuk melihat tujuan aplikasi dan izin efektif. [Referensi API](/api/) menjelaskan kebutuhan Origin saat menulis.
