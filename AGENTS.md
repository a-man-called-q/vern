# Vern contributor guide

Read README.md and docs/plugins.md. Run bun install --frozen-lockfile then bun run check, bun run test and bun run release:check. Use bun run format before review.

Keep the SDK independent. CLI and MCP must go through the same typed plans. Read manifests as data. Never execute plugin code at discovery. Preserve developer source on sync and upgrade. Keep tenant scope in every data query and check permissions on the server. Test rejected operations and isolation as well as successful requests. Never publish from a test or commit generated secrets.

For every UI design, implementation or review task, read and follow .agents/skills/ui-design/SKILL.md by default.
