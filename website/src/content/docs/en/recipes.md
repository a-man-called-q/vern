---
title: Expenses example
---

Use two test accounts to verify separation between an expense creator and an approver. This example uses ordinary numbers for demonstration. For exact financial postings, see [ERP](/en/erp/).

## Install the module

Start in a SaaS project next to `core`. Both accounts should have accepted invitations. The `assign` command replaces existing roles.

```sh
mkdir -p plugins
cp ../core/examples/expenses.json plugins/
bun run vern add expenses
bun run vern add expenses --apply
bun run setup
bun src/server.ts assign owner@example.org acme owner claimant
bun src/server.ts assign reviewer@example.org acme reviewer
bun run vern doctor --architecture
bun run dev
```

## Submit an expense

1. As the owner, open tenant admin, choose **Modules** and enable **expenses** after reviewing the preview.
2. Choose **Acme / Expenses**, click **New record**, enter a title and amount, then save.
3. Open the row and click **Submit**. The state changes from `draft` to `submitted`.

## Verify the outcome

Sign in as the reviewer and select **Approve** or **Reject**. Rejection requires a reason. The owner receives a notification. Audit history records the decision, and the Analytics total includes every status, including drafts.
