import { chromium } from "playwright-core"
import { createServer } from "node:http"
import { readFile, mkdir } from "node:fs/promises"
import { extname, resolve } from "node:path"
import assert from "node:assert/strict"
const root = resolve(".scratch/storybook")
const types: Record<string, string> = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".html": "text/html",
  ".css": "text/css",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
}
const server = createServer(async (req, res) => {
  try {
    const path = resolve(root, "." + new URL(req.url!, "http://localhost").pathname)
    if (!path.startsWith(root + "/")) throw Error()
    const content = await readFile(path)
    res
      .writeHead(200, { "Content-Type": types[extname(path)] ?? "application/octet-stream" })
      .end(content)
  } catch {
    res.writeHead(404).end()
  }
})
const browser = await chromium.launch({ executablePath: process.env.VERN_CHROMIUM })
try {
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready))
  const address = server.address()
  assert(address && typeof address === "object")
  const origin = "http://127.0.0.1:" + address.port
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  const entries = JSON.parse(await readFile(resolve(root, "index.json"), "utf8")).entries
  const story = async (id: string) => {
    await page.goto(origin + "/iframe.html?viewMode=story&id=" + id)
    await page
      .locator("#storybook-root .vern")
      .waitFor()
      .catch((error) => {
        throw new Error(id + " failed to render. " + errors.join(", "), { cause: error })
      })
    await page.evaluate(() => document.fonts.ready)
  }
  const { VERN_SCREENSHOTS: output, VERN_BASELINE: baseline } = process.env
  if (output && baseline)
    assert.notEqual(
      resolve(output),
      resolve(baseline),
      "Keep reference and output directories separate",
    )
  if (output) await mkdir(output, { recursive: true })
  const changed: string[] = []
  const ids = Object.keys(entries).filter((id) => entries[id].type === "story")
  const docs = Object.keys(entries).filter(
    (id) => entries[id].type === "docs" && entries[id].title.startsWith("Components/"),
  )
  await story("overview-component-catalog--browse")
  await page.getByRole("link", { name: "Button", exact: true }).waitFor()
  assert.equal(await page.getByRole("link").count(), docs.length)
  await page.getByRole("searchbox").fill("splitbutton")
  assert.equal(await page.getByRole("link").count(), 1)
  assert.equal(
    await page.getByRole("link").getAttribute("href"),
    "./?path=/docs/components-actions-splitbutton--docs",
  )
  await page.goto(origin + "/iframe.html?viewMode=docs&id=components-actions-button--docs")
  await page.locator("#storybook-docs .vern").first().waitFor()
  await story("components-navigation-tablist--default")
  await page.getByRole("tab", { name: "Shipping" }).press("ArrowRight")
  await page.getByRole("tabpanel", { name: "Returns" }).waitFor()
  await story("components-overlays-dialog--default")
  const trigger = page.getByRole("button", { name: "View address" })
  await trigger.click()
  await page.getByRole("dialog").waitFor()
  await page.keyboard.press("Escape")
  await page.getByRole("dialog").waitFor({ state: "hidden" })
  await page.locator("button:focus").filter({ hasText: "View address" }).waitFor()
  await story("components-actions-menubutton--unavailable-action")
  await page.getByRole("button", { name: "Export" }).press("Enter")
  await page.getByRole("menuitem", { name: "PDF", disabled: true }).waitFor()
  await page.keyboard.press("Enter")
  await page.locator("output").filter({ hasText: "JSON" }).waitFor()
  await story("components-inputs-tagpicker--default")
  const picker = page.getByRole("combobox", { name: "Warehouses" })
  await picker.fill("We")
  await picker.press("Enter")
  assert.equal(await picker.inputValue(), "")
  await page.getByRole("button", { name: "Remove Central" }).click()
  await page.getByRole("button", { name: "Remove West" }).waitFor()
  assert.deepEqual(
    await page
      .locator('input[name="warehouses"]')
      .evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value)),
    ["West"],
  )
  for (const id of ids) {
    await story(id)
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      for (const colorScheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme })
        // Use the same theme control as a consumer.
        const toggle = page.getByRole("button", { name: "Use " + colorScheme + " theme" })
        if (await toggle.count()) await toggle.click()
        await page.locator('.vern[data-theme="' + colorScheme + '"]').waitFor()
        const canvas = colorScheme === "dark" ? "rgb(9, 9, 11)" : "rgb(255, 255, 255)"
        const primary = colorScheme === "dark" ? "rgb(250, 250, 250)" : "rgb(24, 24, 27)"
        await page.mouse.move(0, 0)
        const actions = await page
          .locator(".vern .v-default")
          .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor))
        assert(
          actions.every((color) => color === primary),
          id + " Zinc primary",
        )
        const surfaces = await page
          .locator(".vern, .v-auth, .v-shell")
          .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor))
        assert.equal(surfaces[0], canvas, id + " canvas")
        assert(
          surfaces.every((color) => color === canvas || color === "rgba(0, 0, 0, 0)"),
          id + " workspace",
        )
        assert(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          id + " overflows at " + width,
        )
        if (output || baseline) {
          const file = id + "-" + width + "-" + colorScheme + ".png"
          await page.mouse.move(0, 0)
          await page.evaluate(() => document.fonts.ready)
          const shot = await page.screenshot({
            animations: "disabled",
            path: output ? resolve(output, file) : undefined,
          })
          if (baseline && !shot.equals(await readFile(resolve(baseline, file)))) changed.push(file)
        }
      }
    }
  }
  await story("forms--subscription")
  const org = page.getByRole("combobox", { name: "Organization" })
  await org.fill("Ac")
  await org.press("Enter")
  const plan = page.getByRole("combobox", { name: "Plan" })
  await plan.focus()
  await page.keyboard.press("Enter")
  await page.getByRole("option", { name: "Operations" }).waitFor()
  await page.keyboard.press("b")
  await page.locator("[role=option]:focus").filter({ hasText: "Business" }).waitFor()
  await page.keyboard.press("Enter")
  await page.getByText("Preview changes", { exact: true }).click()
  await page.locator("output").filter({ hasText: "Acme, Business" }).waitFor()
  await page.getByText("Reset", { exact: true }).click()
  assert.equal(await org.inputValue(), "")
  await plan.getByText("Choose plan").waitFor()
  await story("workspace--warehouse")
  await page.getByRole("button", { name: "Add item" }).click()
  await page.getByRole("combobox", { name: "Warehouse" }).click()
  await page.keyboard.press("Escape")
  await page.getByRole("dialog").waitFor()
  await page.keyboard.press("Escape")
  await page.getByRole("dialog").waitFor({ state: "hidden" })
  assert.deepEqual(errors, [])
  assert.deepEqual(changed, [], "Review changed screenshots: " + changed.join(", "))
  console.log(
    ids.length +
      " stories passed across three widths and two themes. Keyboard, reset and drawer checks passed.",
  )
} finally {
  await browser.close()
  server.close()
}
