---
title: Tenant modules
---

Install a plugin once in the workspace. A `tenant` policy lets each organization activate modules offered by its plan. Plugins without a tenant policy stay global.

## Manifest policy

```json
{
  "tenant": { "defaultEnabled": false, "plans": ["pro", "enterprise"] },
  "requires": ["expenses@1"]
}
```

Add this fragment to a plugin that depends on Expenses. The starting plan is `basic`. An empty plan list allows all plans. Required dependencies activate together when eligible.

## Activate from the admin app

1. In **Global admin → Subscriptions**, load the organization, choose its plan, preview changes and apply.
2. In tenant admin, open **Modules** and enable the plugin. Check the dependency changes before saving.
3. Assign user roles. Active modules still require action permissions.

## Preview with the API

Send this payload to `POST /api/modules/acme` with an organization admin session. To save, repeat it with `apply: true` and the returned `digest`. On a 409, review current settings again.

```json
{ "module": "expenses", "enabled": true }
```

## Lifecycle

Platform admins can suspend active tenants, archive suspended tenants and mark archived tenants as `deleted`. That final state permanently disables the slug and retains data. Plan changes control access without collecting payments.
