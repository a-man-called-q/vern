---
title: Core concepts
---

Vern separates web applications, data services and the gateway behind a single origin. The `saas` preset runs five Bun processes under a supervisor.

## Request path

| Initial port | Process | Responsibility |
| --- | --- | --- |
| 3000 | Gateway | Sessions, invitations, memberships and plugins |
| 3001 | Global admin | Platform settings |
| 3002 | Portal | Organization views |
| 3003 | Tenant admin | Organization operations |
| 3004 | Orders | Order validation and persistence |

The gateway forwards data requests to a Hono service, which checks the session and current tenant grants. Each web app has its own TanStack Start build. Check `.vern/processes.json` after adding modules because ports can change.

## Choose a preset

Start with `minimal` for identity only, `api` for an orders API, `internal` for tenant admin, `saas` for the portal and platform admin, or [ERP](/en/erp/) for purchasing.

## Files you own

Edit declarations in `vern.json`. Keep validators in `services/<id>/index.ts`, screens in `apps/<id>/index.tsx` and custom plugins in `src/plugins/`. Preview changes with `bun run vern sync`. Commit `.vern/state.json` alongside reviewed changes. Leave generated files under `.vern` to the planner.
