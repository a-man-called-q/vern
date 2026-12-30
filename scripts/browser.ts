import { chromium } from "playwright-core"
import { execFileSync, spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import assert from "node:assert/strict"
import { resolve } from "node:path"
if (!process.argv[2]) throw Error("Expected disposable SaaS workspace")
const url = "http://localhost:" + (process.env.VERN_TEST_PORT || 3000) + "/apps/tenant-admin/"
const cwd = resolve(process.argv[2]),
  email = randomUUID() + "@example.org",
  password = randomUUID()
const env = {
  ...process.env,
  SQLITE_PATH: resolve(cwd, "browser-" + randomUUID() + ".sqlite"),
  NEW_PASSWORD: password,
}
for (const args of [
  ["setup"],
  ["account", email],
  ["assign", email, "alpha", "owner", "claimant"],
  ["assign", email, "beta", "viewer"],
  ["assign", email, "platform", "admin"],
])
  execFileSync("bun", ["src/server.ts", ...args], { cwd, env })
const { NEW_PASSWORD, ...serverEnv } = env
const child = spawn("bun", [".vern/run.ts", "all"], { cwd, env: serverEnv, stdio: "inherit" })
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.VERN_CHROMIUM })
  const page = await browser.newPage()
  page.setDefaultTimeout(5500)
  const errors: Error[] = []
  page.on("pageerror", (e) => {
    console.log(e.message.slice(0, 300))
    errors.push(e)
  })
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw Error("Supervisor exited")
    try {
      if ((await fetch(url)).ok) break
    } catch {}
    await new Promise((r) => setTimeout(r, 100))
  }
  await page.goto(url, { waitUntil: "networkidle" })
  const button = (name: string) => page.getByRole("button", { name, exact: true })
  const field = (name: string) => page.getByLabel(name, { exact: true })
  const snapshot = async (name: string) => {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (process.env.VERN_SCREENSHOTS)
      await page.screenshot({ path: resolve(process.env.VERN_SCREENSHOTS, name + ".png") })
  }
  await page.setViewportSize({ width: 820, height: 525 })
  await snapshot("signin")
  assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight))
  assert.equal(await page.getByText("Sign in to continue").count(), 0)
  await page.setViewportSize({ width: 375, height: 710 })
  await button("Use an invitation code").click()
  await snapshot("invite")
  assert.equal(await field("Email").count(), 0)
  await button("Back to sign in").click()
  await field("Email").fill(email)
  await field("Password").fill(password)
  await button("Show password").click()
  assert.equal(await field("Password").getAttribute("type"), "text")
  await button("Hide password").click()
  await button("Sign in").click()
  await page.getByText("No orders yet").waitFor()
  await button("New order").click()
  await field("Title").fill("Bananas")
  await field("Quantity").fill("123")
  await button("Create order").click()
  await page.getByText("Bananas").waitFor()
  await page.getByText("Bananas").click()
  await page.getByText("Record ID").waitFor()
  await snapshot("mobile")
  await page.setViewportSize({ width: 1080, height: 660 })
  await button("Close panel").click()
  await snapshot("orders")
  await page.goto(url.replace("tenant-admin", "global-admin") + "?tenant=&section=subscriptions")
  await field("Tenant").fill("alpha")
  await button("Load tenant").click()
  await field("Plan").fill("pro")
  await button("Preview changes").click()
  await button("Apply changes").click()
  await page.getByText("alpha · pro · active").waitFor()
  await page.goto(url + "?tenant=alpha&section=modules")
  await button("Enable expenses").waitFor()
  await snapshot("modules")
  await page.setViewportSize({ width: 375, height: 710 })
  await button("Enable expenses").click()
  await button("Apply changes").waitFor()
  await snapshot("modules-mobile")
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await button("Apply changes").click()
  await button("Disable expenses").waitFor()
  await page.setViewportSize({ width: 1080, height: 660 })
  await page.getByRole("combobox", { name: "Application" }).click()
  await page.getByRole("option", { name: "Alpha / Expenses", exact: true }).click()
  await button("New claim").click()
  await field("Title").fill("Lunch")
  await field("Amount").fill("25")
  await button("Create claim").click()
  await page.getByText("Lunch").click()
  await Promise.all([page.waitForEvent("load"), button("Submit").click()])
  await page.getByText("Lunch").click()
  await page.getByText("submitted · v1").waitFor()
  await page.goto(url + "?tenant=alpha&section=analytics")
  await page.getByText("Total claims").waitFor()
  await snapshot("metrics")
  await page.getByRole("combobox", { name: "Application" }).click()
  await page.getByRole("option", { name: "Alpha / Portal", exact: true }).click()
  await page.waitForURL("**/apps/portal/?tenant=alpha")
  await page.getByText("Bananas").waitFor()
  const loaded = page.waitForResponse((r) => r.url().endsWith("/api/data/beta/orders"))
  await page.getByRole("combobox", { name: "Application" }).click()
  await page.getByRole("option", { name: "Beta / Portal", exact: true }).click()
  assert.deepEqual(await (await loaded).json(), [])
  await page.waitForURL("**/apps/portal/?tenant=beta", { waitUntil: "networkidle" })
  assert.equal(await page.getByText("Bananas").count(), 0)
  assert.equal(await button("New order").count(), 0)
  await button("Sign out").click()
  await button("Use an invitation code").click()
  const token = execFileSync(
    "bun",
    ["src/server.ts", "invite", randomUUID() + "@example.org", "alpha", "viewer"],
    { cwd, env: serverEnv, encoding: "utf8" },
  ).trim()
  await field("Invitation code").fill(token)
  await field("New password").fill(randomUUID())
  await button("Create account").click()
  await page.getByText("Account created. Sign in with your email.").waitFor()
  assert.equal(errors.length, 0)
  console.log("Browser login, hydration, write, cross-app navigation and tenant switch passed")
} finally {
  await browser?.close()
  child.kill()
}
