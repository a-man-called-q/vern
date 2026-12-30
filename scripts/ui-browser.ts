import { chromium } from "playwright-core"
import assert from "node:assert/strict"
import { resolve } from "node:path"
const browser = await chromium.launch({ executablePath: process.env.VERN_CHROMIUM })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, colorScheme: "light" })
  page.on("pageerror", console.error)
  page.setDefaultTimeout(5000)
  const button = (name: string) => page.getByRole("button", { name, exact: true })
  const capture = async (name: string) => {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (process.env.VERN_SCREENSHOTS)
      await page.screenshot({ path: resolve(process.env.VERN_SCREENSHOTS, name + ".png") })
  }
  await page.goto(process.env.VERN_PLAYGROUND_URL ?? "http://127.0.0.1:5173/", {
    waitUntil: "networkidle",
  })
  await capture("foundations")
  await button("Use dark theme").click()
  await page.reload()
  await button("Use light theme").waitFor()
  await button("Toggle sidebar").click()
  await button("Customize").click()
  await page.getByLabel("Brand name").fill("Northwind")
  await button("Apply changes").click()
  await button("Toggle sidebar").click()
  await page.getByText("Northwind").waitFor()
  await button("Components").click()
  await capture("components")
  await button("Data table").click()
  await button("Next page").click()
  await page.getByText("Page 2 of 2").waitFor()
  await page.getByLabel("Filter Color tokens").fill("primary")
  await page.getByText("2 results").waitFor()
  const row = page.locator(".v-row").first()
  await row.press("Enter")
  await page.getByRole("dialog").waitFor()
  await page.keyboard.press("Escape")
  await page.getByRole("dialog").waitFor({ state: "hidden" })
  await page.locator(".v-row:focus").waitFor()
  assert(await row.evaluate((node) => node === document.activeElement))
  await page.setViewportSize({ width: 375, height: 740 })
  await page.getByRole("combobox", { name: "Sort Color tokens" }).click()
  await page.getByRole("option", { name: "Token · Descending" }).click()
  assert.match(await row.innerText(), /--primary-foreground/)
  await capture("table-mobile")
  console.log("Passed theme, navigation, sheet focus, filter, pagination and mobile sorting")
} finally {
  await browser.close()
}
