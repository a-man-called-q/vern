import { z } from "zod"
import { id } from "@vernjs/sdk"
export const erpPermissions = [
  "read",
  "cost",
  "create",
  "submit",
  "approve",
  "finance",
  "receive",
  "invoice",
  "pay",
  "inventory",
  "ledger",
  "audit",
] as const
const money = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
const orderAction = { order: z.uuid(), revision: z.number().int().nonnegative() }
const orderFields = {
  supplier: z.string().trim().min(1).max(140),
  sku: z.string().trim().min(1).max(64),
  quantity: z.number().int().positive().max(1000000000),
  price: money.positive(),
}
export const erpCommand = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("subscribe"),
    plan: z.enum(["suspended", "operations", "business"]),
  }),
  z.strictObject({ action: z.literal("policy"), threshold: money }),
  z.strictObject({
    action: z.literal("unit"),
    id,
    kind: z.enum(["company", "branch", "department", "warehouse"]),
    parent: id.optional(),
  }),
  z.strictObject({
    action: z.literal("role"),
    id,
    permissions: z.array(z.enum(erpPermissions)).min(1).max(erpPermissions.length),
    ceiling: money,
  }),
  z.strictObject({
    action: z.literal("assign"),
    email: z.email().toLowerCase(),
    unit: id,
    roles: z.array(id).max(32),
  }),
  z.strictObject({
    action: z.literal("create"),
    warehouse: id,
    ...orderFields,
  }),
  z.strictObject({
    action: z.literal("edit"),
    ...orderAction,
    ...orderFields,
  }),
  z.strictObject({
    action: z.enum(["submit", "approve", "finance", "reject", "revise", "receive", "invoice", "pay"]),
    ...orderAction,
  }),
])
export type ErpCommand = z.infer<typeof erpCommand>
