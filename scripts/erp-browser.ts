import { chromium } from "playwright-core"
import { execFileSync, spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { resolve } from "node:path"
import assert from "node:assert/strict"
const cwd = resolve(mkdtempSync(resolve(tmpdir(), "vern-erp-")), "demo")
const port = Number(process.env.VERN_ERP_PORT || 3560)
const origin = "http://localhost:" + port
execFileSync("bun", ["scripts/release.ts", cwd, "erp", "--port", String(port)], { stdio: "inherit" })
// Exercise a consumer-only feature across a simulated framework patch.
const run = (...args: string[]) => execFileSync("bun", args, { cwd, stdio: "inherit" })
const read = (path: string) => readFileSync(resolve(cwd, path), "utf8")
const write = (path: string, source: string) => writeFileSync(resolve(cwd, path), source)
write(
  "src/application.ts",
  `import {business} from "./purchasing"
import type {Application} from "@vernjs/runtime"
const application:Application=ctx=>{
 const base=business(ctx)
 return {...base,mount(router){
  base.mount(router)
  router.get("/:tenant/delivery",c=>{
    if(!c.get("identity").memberships.some(m=>m.tenant===c.req.param("tenant")))return c.json({error:"Denied"},403)
    return c.json({method:"Warehouse pickup"})
  })
 }}
}
export default application
`,
)
write(
  "apps/backoffice/index.tsx",
  `import React,{useEffect,useState} from "react"
import {Backoffice} from "../../src/purchasing/screen"
import type {WorkspaceScreenProps} from "@vernjs/react"
export default function Home(props:WorkspaceScreenProps){
 const [method,set]=useState("")
 useEffect(()=>{fetch("/api/erp/"+props.tenant+"/delivery").then(r=>r.json()).then(d=>set(d.method))},[props.tenant])
 return <Backoffice {...props} shell={(nav,title,body)=>props.shell(nav,title,<><p>{method}</p>{body}</>)}/>
}
`,
)
const config = JSON.parse(read("vern.json"))
config.application.models.delivery = { method: "string" }
write("vern.json", JSON.stringify(config))
run("run", "vern", "sync", "--apply")
const files = [
  "src/application.ts",
  "apps/backoffice/index.tsx",
  "src/events.ts",
  "src/purchasing/index.ts",
  "src/purchasing/tables.ts",
  "src/purchasing/schema.ts",
  "src/purchasing/screen.tsx",
  "vern.json",
]
const before = files.map(read)
execFileSync("bun", ["scripts/registry-test.ts", cwd, "--upgrade-only"], { stdio: "inherit" })
assert.deepEqual(files.map(read), before)
run("run", "check")
run("run", "build")
execFileSync("bun", ["scripts/erp-demo.ts", cwd], { stdio: "inherit" })
const users = JSON.parse(readFileSync(cwd + "/.env.demo.json", "utf8"))
const child = spawn("bun", [".vern/run.ts", "all"], { cwd, stdio: "inherit" })
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.VERN_CHROMIUM })
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw Error("Gateway stopped")
    try {
      if ((await fetch(origin + "/apps/backoffice/")).ok) break
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  const page = await browser.newPage({ viewport: { width: 1120, height: 720 } })
  const errors: Error[] = []
  page.on("pageerror", (e) => errors.push(e))
  page.setDefaultTimeout(6000)
  const button = (name: string) => page.getByRole("button", { name, exact: true })
  const field = (name: string) => page.getByLabel(name, { exact: true })
  const text = (name: string) => page.getByText(name, { exact: true })
  async function screenshot(name: string) {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (process.env.VERN_SCREENSHOTS)
      await page.screenshot({ path: resolve(process.env.VERN_SCREENSHOTS, "erp-" + name + ".png") })
  }
  const login = async (role: string) => {
    await page.context().clearCookies()
    await page.goto(origin + "/apps/backoffice/?tenant=acme", { waitUntil: "networkidle" })
    await field("Email").fill(users[role].email)
    await field("Password").fill(users[role].password)
    await button("Sign in").click()
    await page
      .getByRole("heading", { name: role === "owner" ? "Overview" : "Purchase orders", level: 1 })
      .waitFor()
  }
  const sku = "SKU-" + randomUUID().slice(0, 6)
  await login("buyer")
  await text("Warehouse pickup").waitFor()
  await button("New order").click()
  const warehouse = page.getByRole("combobox", { name: "Warehouse" })
  await warehouse.click()
  await page.getByRole("option", { name: "Central" }).waitFor()
  await page.keyboard.press("Escape")
  await warehouse.waitFor()
  await warehouse.click()
  await page.getByRole("option", { name: "Central" }).click()
  await field("Supplier").fill("Test supplier")
  await field("SKU").fill(sku)
  await field("Quantity").fill("20")
  await field("Unit price (IDR)").fill("300000")
  await page.getByRole("dialog").getByText("Rp 6.000.000", { exact: true }).waitFor()
  await screenshot("create")
  await button("Create order").click()
  await text(sku).click()
  await button("Submit for approval").click()
  await page.getByRole("dialog").getByText("Awaiting approval", { exact: true }).waitFor()
  await button("Close panel").click()
  assert.equal(await button("Approve order").count(), 0)
  await login("manager")
  await text(sku).click()
  await screenshot("approval")
  await button("Approve order").click()
  await page.getByRole("dialog").getByText("Finance review", { exact: true }).waitFor()
  await button("Close panel").click()
  await page.getByRole("combobox", { name: "Application" }).click()
  await page.getByRole("option", { name: "Beta / Backoffice", exact: true }).click()
  await text("No purchase orders").waitFor()
  assert.equal(await text(sku).count(), 0)
  assert.equal(await button("New order").count(), 0)
  await login("finance")
  await text(sku).click()
  await button("Approve as finance").click()
  await page.getByRole("dialog").getByText("Approved", { exact: true }).waitFor()
  await button("Close panel").click()
  await login("warehouse")
  await page.setViewportSize({ width: 375, height: 740 })
  await text(sku).click()
  assert.equal(await text("Rp 6.000.000").count(), 0)
  await button("Receive goods").click()
  await page.getByRole("dialog").getByText("Received", { exact: true }).waitFor()
  await button("Close panel").click()
  await button("Stock").click()
  await text(sku).waitFor()
  await screenshot("stock")
  await page.setViewportSize({ width: 1120, height: 720 })
  await login("finance")
  await text(sku).click()
  await button("Record invoice").click()
  await page.getByRole("dialog").getByText("Invoiced", { exact: true }).waitFor()
  await button("Record payment").click()
  await page.getByRole("dialog").getByText("Paid", { exact: true }).waitFor()
  await button("Close panel").click()
  await button("Journal").click()
  assert.equal(await text("Rp 6.000.000").count(), 3)
  await screenshot("journal")
  await login("owner")
  await screenshot("overview")
  await text("Payment recorded").click()
  await page
    .getByRole("dialog")
    .getByText("Test supplier / " + sku)
    .waitFor()
  await button("Close panel").click()
  await button("Access").click()
  await text("Assignments").waitFor()
  await screenshot("access")
  await button("Audit").click()
  await text("Pay").waitFor()
  assert.equal((await page.request.get(origin + "/api/members")).status(), 403)
  assert.equal((await page.request.get(origin + "/api/erp/acme/subscription")).status(), 403)
  await page.context().clearCookies()
  await page.goto(origin + "/apps/global-admin/?tenant=", { waitUntil: "networkidle" })
  await field("Email").fill(users.admin.email)
  await field("Password").fill(users.admin.password)
  await button("Sign in").click()
  await page.getByRole("combobox", { name: "Find an organization" }).fill("Ac")
  await page.getByRole("option", { name: "Acme" }).click()
  await button("View subscription").click()
  await page.locator(".v-setting strong").filter({ hasText: "Business" }).waitFor()
  await page.getByRole("combobox", { name: "New plan" }).click()
  await page.getByRole("option", { name: "Business", selected: true }).waitFor()
  await screenshot("plan")
  await page.getByRole("option", { name: "Operations" }).click()
  await button("Review changes").click()
  await button("Apply plan").click()
  await text("Changes saved").waitFor()
  await page.locator(".v-setting strong").filter({ hasText: "Operations" }).waitFor()
  assert.deepEqual(errors, [])
  console.log("Passed ERP browser workflow and scoped views")
} finally {
  await browser?.close()
  child.kill()
}
