import { relative, resolve, dirname } from "node:path"
import { readFileSync, lstatSync } from "node:fs"
import type { Config } from "@vernjs/sdk"

export function architecture(root: string, config: Config) {
  const violations: string[] = []
  for (const file of new Bun.Glob("{services,apps,src}/**/*.{ts,tsx,js,mjs}").scanSync({
    cwd: root,
    onlyFiles: true,
    followSymlinks: false,
  })) {
    if (/\/(dist|node_modules|\.tanstack)\//.test(file)) continue
    const full = resolve(root, file)
    if (lstatSync(full).isSymbolicLink()) continue
    const text = readFileSync(full, "utf8")
    const domain = file.includes("/domain/")
    const application = file.includes("/application/")
    const adapter = /\/(http|routes)\//.test(file)
    const runtime = file.match(/^src\/plugins\/([a-z0-9-]+)\.(ts|mjs)$/)
    const fail = (why: string) => violations.push(file + " · " + why)
    if (domain && /\b(fetch\s*\(|(process|Bun)\.env\b)/.test(text))
      fail("Domain uses network or environment")
    if (application && /\bResponse\.json\(/.test(text)) fail("Application returns HTTP responses")
    if (adapter && /\b(db\.transaction\(|sql`)/.test(text)) fail("HTTP adapter owns persistence")
    try {
      const imports = new Bun.Transpiler({ loader: file.endsWith("tsx") ? "tsx" : "ts" }).scanImports(
        text,
      )
      for (const entry of imports) {
        const path = entry.path
        const local = path.startsWith(".") ? relative(root, resolve(dirname(full), path)) : path
        if ((domain || application || adapter) && /^(drizzle-orm|pg|bun:sqlite)(\/|$)/.test(path))
          fail("Database import " + path)
        if ((domain || application) && /^(hono|react|@vernjs\/runtime)(\/|$)/.test(path))
          fail("Framework import " + path)
        if (domain && /\/(application|repositories|http|composition|routes)\//.test(local))
          fail("Domain dependency " + local)
        if (
          local.startsWith("services/") &&
          !file.startsWith("services/" + local.split("/")[1] + "/") &&
          /\/repositories\//.test(local)
        )
          fail("Cross-service repository " + local)
        if (
          runtime &&
          config.plugins.includes(runtime[1]) &&
          path !== "@vernjs/sdk" &&
          !path.startsWith("data:")
        )
          fail("Bundle runtime dependency " + path)
      }
    } catch {
      fail("Unable to parse source")
    }
  }
  return [...new Set(violations)].sort()
}
