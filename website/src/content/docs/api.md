---
title: Referensi API
---

Gunakan origin gateway, biasanya `http://localhost:3000`. Kirim cookie sesi untuk endpoint privat. Permintaan tulis dari browser harus berasal dari origin yang sama dan menggunakan JSON untuk payload terstruktur.

## Akun dan organisasi

| HTTP | Path | Fungsi |
| --- | --- | --- |
| GET | `/healthz` | Kesehatan proses |
| POST | `/api/accept` | Token undangan dan kata sandi |
| POST | `/api/auth/sign-in/email` | Masuk dengan email |
| POST | `/api/auth/sign-out` | Akhiri sesi |
| GET | `/api/me` | Identitas, aplikasi dan izin |
| POST | `/api/members/{tenant}` | Ganti peran berdasarkan email |
| GET, POST | `/api/modules/{tenant}` | Katalog dan perubahan modul |

## Record

Gunakan `/api/data/{tenant}/{service}` untuk GET dan POST. Tambahkan `/{id}` untuk PUT dan DELETE. PUT membutuhkan seluruh kolom.

```js
const result = await fetch("/api/data/acme/orders", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ title: "Box", quantity: 2 })
})
if (!result.ok) throw Error(String(result.status))
console.log(await result.json())
```

## Operasi bisnis

| HTTP | Path |
| --- | --- |
| POST | `/api/approval/{tenant}/{service}/{id}` |
| GET | `/api/audit/{tenant}` |
| GET | `/api/analytics/{tenant}` |
| GET, POST | `/api/notifications/{tenant}` |
| GET, POST | `/api/erp/{tenant}` |

Untuk penulisan ERP, sertakan `Idempotency-Key` unik per perintah. Endpoint plugin berada di `/api/plugins/{tenant}/{plugin}/{path}`.

## Kode respons

`400` berarti input tidak valid, `401` membutuhkan login, `403` menunjukkan masalah izin atau origin, dan `409` berarti terjadi konflik. Untuk `409`, baca status terbaru dan ulangi pratinjau.
