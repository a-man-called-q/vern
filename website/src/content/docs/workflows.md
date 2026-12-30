---
title: Alur kerja & audit
---

Tambahkan `"approval": true` ke definisi layanan baru untuk mengaktifkan persetujuan. Untuk data lama, migrasikan pemilik dan status awal di `vern_approvals` terlebih dahulu.

## Transisi status

| Aksi | Dari | Ke | Syarat |
| --- | --- | --- | --- |
| `submit` | draft, rejected | submitted | Pembuat dengan izin create |
| `approve` | submitted | approved | Peninjau lain |
| `reject` | submitted | rejected | Peninjau lain dan alasan |
| `reopen` | approved | draft | Peninjau lain dan alasan |

Peninjau membutuhkan `claims:read` dan `claims:approve`. Pembuat tidak bisa menyetujui klaim sendiri.

## Kirim keputusan

Gunakan revisi terakhir dari daftar klaim dan kirim ke `POST /api/approval/acme/claims/{id}`. Jika menerima 409, baca ulang catatan sebelum mengambil keputusan.

```json
{ "action": "reject", "revision": 1, "reason": "Missing receipt" }
```

## Audit dan notifikasi

Transisi, audit, notifikasi pembuat, dan event berlangganan disimpan dalam satu transaksi. Buka riwayat audit dengan izin `audit:view`. Lihat [contoh Expenses](/recipes/) untuk mencoba alur lengkap dengan dua akun.
