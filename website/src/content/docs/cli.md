---
title: Referensi CLI
---

Jalankan `bun run vern` di root proyek hasil generator. Perubahan workspace ditampilkan sebagai pratinjau. Tambahkan `--apply` setelah memeriksa daftar file.

## Inspeksi

```sh
bun run vern inspect
bun run vern doctor
bun run vern doctor --architecture
```

`inspect` menampilkan konfigurasi gabungan dan plugin. `doctor` memeriksa file hilang dan perbedaan konfigurasi. `--architecture` menambahkan pemeriksaan impor lintas lapisan dan akses I/O di domain.

## Generator

```sh
bun run vern generate service inventory --fields sku:string,stock:number --apply
bun run vern generate app warehouse --links inventory --apply
bun run vern generate role stockist --permissions warehouse:open,inventory:read --apply
bun run vern grant stockist --permissions inventory:create --apply
```

Gunakan `link APP SERVICE` untuk menghubungkan layar dan layanan yang sudah ada. [Impor Dim](/dim/) dapat membuat beberapa deklarasi sekaligus.

## Plugin dan pembaruan

| Perintah | Fungsi |
| --- | --- |
| `add ID` | Aktifkan manifest lokal |
| `remove ID` | Lepas kontribusi dan pertahankan source |
| `sync` | Selaraskan file dengan deklarasi |
| `upgrade --offline` | Tinjau migrasi dengan CLI lokal |
| `review PACKAGE --to VERSION` | Periksa paket dan integrity sebelum instalasi |

Buat checkpoint Git dan cadangan database sebelum upgrade. Periksa kembali dengan `bun run check`, `bun run test` dan `bun run build`.
