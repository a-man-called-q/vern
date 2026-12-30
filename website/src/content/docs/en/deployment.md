---
title: Deployment
---

Run `bun run setup` before starting an upgraded project against a backed-up database. Use SQLite with a persistent volume on a single host or PostgreSQL for shared connections.

## Production configuration

- Set `APP_URL` to your public HTTPS origin and `BETTER_AUTH_SECRET` to a random secret of at least 32 characters. Keep both on the server.
- For PostgreSQL, set both `database` and the `sqlite` plugin entry to `postgres` before first setup, then run `bun run vern sync --apply`. Supply `DATABASE_URL` and `POSTGRES_PASSWORD` for Compose. Switching drivers does not migrate data.

## Docker Compose

```sh
docker compose config -q
docker compose build
docker compose run --rm gateway bun run setup
docker compose up -d
docker compose ps
```

Put a TLS reverse proxy in front of the gateway. Check `GET /healthz`, then test login and access across two tenants. Verify backup restoration before serving users.

## Object storage

Set `VERN_STORAGE` to `database`, `local` or `s3`. For local storage, set `VERN_STORAGE_DIR` to a private volume. For S3, supply `VERN_S3_BUCKET`, `VERN_S3_ACCESS_KEY` and `VERN_S3_SECRET_KEY`, plus endpoint and region if needed. Each object is limited to 1 MiB.
