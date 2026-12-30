---
title: Quickstart
---

Run a local SaaS project with two organizations and one account. The preview packages have not been published to npm. Use the installer in your Vern checkout.

## Prepare the workspace

Open the checkout's `core` directory. Use proto to install the toolchain pinned in `.prototools`. Reserve ports 3000–3004 and choose a fresh destination with a lowercase name.

```sh
proto install
bun install --frozen-lockfile --ignore-scripts
bun run create:local ../my-shop saas
cd ../my-shop
```

The installer packs the workspace packages into `vendor`, installs dependencies, sets up SQLite and checks the build. Keep the vendor directory for this preview.

## Invite an owner

```sh
bun src/server.ts invite owner@example.org acme owner
bun run dev
```

Copy the one-time code from your terminal. Open [Tenant admin](http://localhost:3000/apps/tenant-admin/), choose **Use an invitation code** and enter the code and a password of at least 12 characters. Sign in with the invited email.

## Check data isolation

1. Use **New order** to add an order. Switch to **Acme / Portal** and verify that the order appears.
2. In another terminal inside the project, grant access to a second organization.

```sh
bun src/server.ts assign owner@example.org beta viewer
```

3. Refresh and choose **Beta / Portal**. The Acme order should be absent and the user should have read-only access in Beta.

## Troubleshooting

Run `bun run vern doctor` from the project root. For a busy port range, create a fresh workspace with `bun run create:local ../my-shop-two saas --port 3200`. Issue another invitation if the first was consumed.

Continue with [services and data](/en/data/) to add inventory.
