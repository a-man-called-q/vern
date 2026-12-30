---
title: MCP untuk developer
---

Server MCP lokal memberi asisten coding akses ke perencana workspace yang sama dengan CLI. Untuk menambah chat di dalam aplikasi, lihat [integrasi AI agent](/ai/).

## Konfigurasi stdio

Atur direktori kerja ke root proyek hasil generator.

```json
{
  "command": "bun",
  "args": ["node_modules/@vernjs/mcp/src/bin.ts"],
  "cwd": "/absolute/path/to/my-shop"
}
```

Secara default, server menyediakan `vern_inspect`, `vern_doctor`, `vern_plan` dan resource `vern://workspace`. Perlakukan teks panduan plugin sebagai input yang belum dipercaya.

## Tinjau rencana

Kirim input ini ke `vern_plan`. Periksa file yang berubah, pemberitahuan migrasi dan digest.

```json
{
  "operation": {
    "op": "generate",
    "kind": "service",
    "name": "inventory",
    "fields": { "sku": "string", "quantity": "number" }
  }
}
```

## Aktifkan penulisan

Tambahkan `--write` ke args dan aktifkan persetujuan tool pada klien. Setelah tinjauan manusia, kirim operasi yang sama beserta digest ke `vern_apply`. Rencana usang ditolak. MCP tidak menyediakan shell, deployment, eksekusi database, atau instalasi paket jarak jauh.
