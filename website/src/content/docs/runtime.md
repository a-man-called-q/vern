---
title: Runtime SDK
---

Gateway memuat setiap plugin runtime dalam proses Deno terpisah. `setup` mendaftarkan handler, `start` berjalan setelah semua plugin siap, dan `stop` dipanggil dalam urutan terbalik saat shutdown.

## Endpoint pertama

Simpan manifest berikut sebagai `plugins/greeting.json` dan kode TypeScript sebagai `src/plugins/greeting.ts`.

```json
{
  "id": "greeting", "version": "1.0.0", "sdk": 1,
  "description": "Tenant greeting",
  "runtime": { "actions": ["hello"] },
  "roles": {
    "greeter": {
      "scope": "organization",
      "permissions": ["greeting:run-hello"]
    }
  }
}
```

```ts
import { defineRuntimePlugin } from "@vernjs/sdk"

export default defineRuntimePlugin({
  id: "greeting",
  setup(ctx) {
    ctx.route("GET", "/hello", {
      action: "hello",
      handler(scope) {
        return Response.json({ tenant: scope.tenant, user: scope.user.id })
      },
    })
  },
})
```

Jalankan `bun run vern add greeting --apply`, berikan peran `greeter` dan mulai ulang gateway. Buka `/api/plugins/acme/greeting/hello` dengan sesi aktif.

## API dalam handler

| API | Fungsi |
| --- | --- |
| `scope.db` | Baca dan tulis record dengan izin layanan |
| `scope.services.available` | Periksa layanan opsional sebelum memanggilnya |
| `scope.tools.list` | Temukan tool yang diizinkan |
| `scope.storage` | Simpan data per tenant, plugin, dan pengguna |
| `ctx.http.fetch` | Panggilan HTTP dengan timeout dan circuit breaker |

## Job dan event

Tunggu `scope.jobs.enqueue(name, data)` untuk menerima ID setelah penyimpanan. Worker mengecek ulang izin dan mencoba sampai tiga kali. Gunakan `scope.jobId` untuk mencegah efek ganda.

`scope.events.emit` menunggu listener secara langsung. `scope.events.publish` membuat job terpisah untuk setiap penerima di `runtime.subscriptions`. Gunakan `records.created` untuk menerima perubahan yang disimpan bersama transaksi record.

## Batas akses

Deklarasikan akses database, host jaringan melalui nama variabel URL, layanan, event, dan tool di `runtime.access`. Proses tidak menerima cookie pengguna. Semua tenant memakai proses plugin yang sama, jadi simpan data pengguna di storage sesuai scope.
