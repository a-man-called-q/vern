---
title: Integrasi AI agent
---

Contoh `ai-agent` meneruskan chat secara streaming, menyimpan enam percakapan tanya-jawab terakhir per pengguna dan tenant, serta menyediakan tool waktu UTC yang hanya membaca data.

## Pasang contoh

Dari proyek SaaS di sebelah folder `core`, jalankan perintah ini. Sesuaikan jalur jika nama folder checkout berbeda.

```sh
mkdir -p plugins src/plugins
cp ../core/examples/ai-agent/ai-agent.json plugins/
cp ../core/examples/ai-agent/ai-agent.ts src/plugins/
bun run vern add ai-agent
bun run vern add ai-agent --apply
bun run setup
bun src/server.ts assign owner@example.org acme owner chat-user
```

## Konfigurasi provider

Atur variabel berikut di `.env` privat pada server. Pilih endpoint chat completions yang mendukung streaming function calls. Gunakan HTTPS atau HTTP di loopback.

| Variabel | Isi |
| --- | --- |
| `AI_CHAT_URL` | URL lengkap endpoint |
| `AI_MODEL` | ID model yang tersedia |
| `AI_API_KEY` | Kunci bila diperlukan |

## Uji chat

Mulai ulang gateway lalu jalankan kode berikut dari konsol browser di aplikasi yang sudah login.

```js
const url = "/api/plugins/acme/ai-agent"
const response = await fetch(url + "/chat", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ message: "What time is it in UTC? Use the clock tool." })
})
console.log(response.status, await response.text())
```

Model dapat melakukan tiga putaran tool, maksimal empat panggilan tiap putaran. Kode contoh mengumpulkan stream sebelum menampilkannya di konsol.

## Privasi dan riwayat

Provider menerima riwayat, pesan baru, deskripsi tool dan hasil tool. Hapus riwayat dengan `DELETE /api/plugins/acme/ai-agent/memory`. Untuk aksi yang mengubah data, minta persetujuan manusia melalui [alur kerja](/workflows/).
