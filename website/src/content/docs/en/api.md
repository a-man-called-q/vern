---
title: API reference
---

Use the gateway origin, normally `http://localhost:3000`. Include the session cookie on private requests. Send browser writes from the same origin and encode structured bodies as JSON.

## Accounts and organizations

| HTTP | Path | Purpose |
| --- | --- | --- |
| GET | `/healthz` | Process health |
| POST | `/api/accept` | Invitation token and password |
| POST | `/api/auth/sign-in/email` | Email sign-in |
| POST | `/api/auth/sign-out` | End session |
| GET | `/api/me` | Identity, applications and grants |
| POST | `/api/members/{tenant}` | Replace roles by email |
| GET, POST | `/api/modules/{tenant}` | Module catalog and changes |

## Record

Use `/api/data/{tenant}/{service}` for GET and POST. Append `/{id}` for PUT and DELETE. PUT requires the full record.

```js
const result = await fetch("/api/data/acme/orders", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ title: "Box", quantity: 2 })
})
if (!result.ok) throw Error(String(result.status))
console.log(await result.json())
```

## Business operations

| HTTP | Path |
| --- | --- |
| POST | `/api/approval/{tenant}/{service}/{id}` |
| GET | `/api/audit/{tenant}` |
| GET | `/api/analytics/{tenant}` |
| GET, POST | `/api/notifications/{tenant}` |
| GET, POST | `/api/erp/{tenant}` |

Supply a unique `Idempotency-Key` per ERP command. Plugin endpoints live under `/api/plugins/{tenant}/{plugin}/{path}`.

## Response codes

`400` indicates invalid input, `401` requires a session, `403` indicates a permission or origin failure, and `409` indicates a conflict. For `409`, read the latest state and repeat the preview.
