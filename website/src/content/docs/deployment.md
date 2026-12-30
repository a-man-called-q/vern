---
title: Deployment
---

Siapkan proyek dengan `bun run setup` sebelum menjalankan versi baru pada database yang sudah dicadangkan. Gunakan SQLite dengan volume persisten untuk satu host atau PostgreSQL untuk koneksi bersama.

## Konfigurasi produksi

- Atur `APP_URL` ke alamat HTTPS publik dan `BETTER_AUTH_SECRET` ke rahasia acak minimal 32 karakter. Simpan di server.
- Untuk PostgreSQL, ubah `database` dan plugin `sqlite` menjadi `postgres` sebelum setup pertama, lalu jalankan `bun run vern sync --apply`. Sediakan `DATABASE_URL` dan `POSTGRES_PASSWORD` untuk Compose. Pergantian driver tidak memindahkan data.

## Docker Compose

```sh
docker compose config -q
docker compose build
docker compose run --rm gateway bun run setup
docker compose up -d
docker compose ps
```

Pasang reverse proxy dengan TLS di depan gateway. Periksa `GET /healthz` lalu uji login dan akses dua tenant. Uji pemulihan cadangan sebelum melayani pengguna.

## Penyimpanan objek

`VERN_STORAGE` mendukung `database`, `local`, atau `s3`. Untuk lokal, atur `VERN_STORAGE_DIR` ke volume privat. Untuk S3, sediakan `VERN_S3_BUCKET`, `VERN_S3_ACCESS_KEY`, `VERN_S3_SECRET_KEY` serta endpoint dan region bila perlu. Batas tiap objek adalah 1 MiB.
