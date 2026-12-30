---
title: Workflows & audit
---

Set `"approval": true` on a new service to enable approvals. For existing records, migrate creators and initial states into `vern_approvals` first.

## State transitions

| Action | From | To | Requirement |
| --- | --- | --- | --- |
| `submit` | draft, rejected | submitted | Creator with create permission |
| `approve` | submitted | approved | Another reviewer |
| `reject` | submitted | rejected | Another reviewer and a reason |
| `reopen` | approved | draft | Another reviewer and a reason |

A reviewer needs `claims:read` and `claims:approve`. Creators cannot approve their own claims.

## Send a decision

Use the latest revision from the claims list and send this body to `POST /api/approval/acme/claims/{id}`. If the server returns 409, reload the record before deciding again.

```json
{ "action": "reject", "revision": 1, "reason": "Missing receipt" }
```

## Audit and notifications

The transition, audit entry, creator notification and subscribed events commit together. Open audit history with `audit:view`. Try the [Expenses recipe](/en/recipes/) with two accounts.
