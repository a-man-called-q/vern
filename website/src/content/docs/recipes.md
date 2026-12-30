---
title: Contoh Expenses
---

Gunakan dua akun uji untuk memeriksa batas antara pembuat klaim dan pemberi persetujuan. Contoh ini memakai angka biasa untuk demonstrasi. Untuk pencatatan keuangan presisi, lihat [ERP](/erp/).

## Pasang modul

Mulai dari proyek SaaS di sebelah folder `core`. Pastikan kedua akun sudah menerima undangan. Perintah `assign` mengganti daftar peran yang ada.

```sh
mkdir -p plugins
cp ../core/examples/expenses.json plugins/
bun run vern add expenses
bun run vern add expenses --apply
bun run setup
bun src/server.ts assign owner@example.org acme owner claimant
bun src/server.ts assign reviewer@example.org acme reviewer
bun run vern doctor --architecture
bun run dev
```

## Ajukan biaya

1. Sebagai pemilik, buka admin tenant, pilih **Modul**, lalu aktifkan **expenses** setelah meninjau pratinjau.
2. Pilih **Acme / Expenses**, klik **New record**, isi judul dan nominal, lalu simpan.
3. Buka baris klaim dan klik **Submit**. Status berubah dari `draft` menjadi `submitted`.

## Tinjau hasil

Masuk sebagai reviewer dan pilih **Approve** atau **Reject**. Penolakan membutuhkan alasan. Pemilik menerima notifikasi. Riwayat audit menyimpan keputusan, dan total pengajuan di Analitik mencakup semua status termasuk draf.
