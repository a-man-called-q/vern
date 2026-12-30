# Purchasing workspace

Run bun install, bun run setup and bun run dev. For PostgreSQL configure DATABASE_URL first.
For a fresh SQLite demo run bun src/demo.ts once after setup. Use the generated .env.demo.json for local logins.
Use /apps/global-admin/ for plans and /apps/backoffice/?tenant=acme for operations.
The buyer creates and submits a purchase. A manager approves it and finance reviews orders over the threshold.
Warehouse staff receive goods. Finance records invoices and verified external payments.
Edit src/purchasing and apps directly. Update the application metadata in vern.json alongside domain changes.
