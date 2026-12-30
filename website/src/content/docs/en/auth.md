---
title: Authentication & permissions
---

Vern uses Better Auth for sessions and reloads memberships on each request. One email can hold different roles in several organizations.

## Invitations and roles

```sh
bun src/server.ts invite owner@example.org acme owner
# After accepting the invitation
bun src/server.ts assign owner@example.org beta viewer
bun src/server.ts assign owner@example.org acme owner operator
bun src/server.ts assign owner@example.org platform admin
```

An invitation lasts one day and can be used once. Each `assign` replaces all roles in that scope. To revoke Beta access, run `bun src/server.ts assign owner@example.org beta` without a role.

## Permission scopes

- `organizations:manage` governs the platform. Reading tenant records still requires organization membership.
- `members:manage` manages memberships. `modules:manage` controls module activation.
- `orders:read` permits reading orders. `orders:create` permits creating them.
- `ai-agent:run-chat` authorizes a plugin chat action when the module is active.

Check `GET /api/me` with an active session to inspect destinations and effective grants. See the [API reference](/en/api/) for write request requirements.
