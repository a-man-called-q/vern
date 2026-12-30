---
title: Modul per tenant
---

Instalasi plugin berlaku untuk workspace. Kebijakan `tenant` memungkinkan tiap organisasi memilih modul yang tersedia pada paketnya. Tanpa kebijakan ini plugin tetap global.

## Kebijakan manifest

```json
{
  "tenant": { "defaultEnabled": false, "plans": ["pro", "enterprise"] },
  "requires": ["expenses@1"]
}
```

Masukkan fragmen ini ke manifest plugin yang memerlukan Expenses. Paket awal adalah `basic`. Daftar paket kosong mengizinkan semua paket. Dependensi wajib akan ikut diaktifkan jika paket mengizinkan.

## Aktivasi melalui admin

1. Di **Global admin → Subscriptions**, pilih organisasi, atur paket, tinjau dampak lalu simpan.
2. Di admin tenant, buka **Modul** dan aktifkan plugin. Tinjau dependensi yang ikut berubah.
3. Berikan peran pengguna. Modul aktif tetap memerlukan izin aksi.

## Pratinjau melalui API

Kirim payload berikut ke `POST /api/modules/acme` dengan sesi admin organisasi. Untuk menyimpan, ulangi payload dengan `apply: true` dan `digest` dari respons. Respons 409 mengharuskan pemeriksaan ulang konfigurasi.

```json
{ "module": "expenses", "enabled": true }
```

## Siklus hidup

Admin platform dapat menangguhkan tenant aktif, mengarsipkan tenant yang ditangguhkan, dan menandai arsip sebagai `deleted`. Status terakhir ini permanen dan mempertahankan data. Perubahan paket mengatur akses tanpa menagih pembayaran.
