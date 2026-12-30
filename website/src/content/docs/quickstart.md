---
title: Mulai cepat
---

Jalankan aplikasi SaaS lokal dengan dua organisasi dan satu akun. Semua perintah di halaman ini memakai paket dari source Vern. Versi preview belum terbit di npm.

## Siapkan workspace

Buka folder `core` di checkout Vern. Pasang toolchain dari `.prototools` dengan proto. Siapkan port 3000–3004 dan direktori tujuan baru. Gunakan nama huruf kecil seperti `my-shop`.

```sh
proto install
bun install --frozen-lockfile --ignore-scripts
bun run create:local ../my-shop saas
cd ../my-shop
```

Installer menyalin paket ke `vendor`, memasang dependensi, menyiapkan SQLite, dan menguji build. Pertahankan folder `vendor` selama memakai preview ini.

## Undang pemilik

```sh
bun src/server.ts invite owner@example.org acme owner
bun run dev
```

Salin kode sekali pakai dari terminal. Buka [Tenant admin](http://localhost:3000/apps/tenant-admin/), pilih **Use an invitation code**, lalu masukkan kode dan kata sandi minimal 12 karakter. Masuk dengan email undangan.

## Periksa isolasi data

1. Buat pesanan melalui **New order**. Beralih ke **Acme / Portal** dan pastikan pesanan terlihat.
2. Dari terminal kedua di folder proyek, jalankan perintah berikut.

```sh
bun src/server.ts assign owner@example.org beta viewer
```

3. Muat ulang dan pilih **Beta / Portal**. Pesanan Acme tidak muncul dan akun hanya dapat membaca data Beta.

## Jika ada masalah

Jalankan `bun run vern doctor` dari root proyek. Jika port terpakai, pilih rentang lain saat membuat proyek, misalnya `bun run create:local ../my-shop-two saas --port 3200`. Jika kode undangan sudah terpakai, buat kode baru.

Lanjutkan dengan [layanan dan data](/data/) untuk menambahkan inventaris.
