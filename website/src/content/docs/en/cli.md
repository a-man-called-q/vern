---
title: CLI reference
---

Run `bun run vern` in a generated project root. Workspace operations preview file changes by default. Append `--apply` after reviewing the plan.

## Inspect a project

```sh
bun run vern inspect
bun run vern doctor
bun run vern doctor --architecture
```

Inspect shows merged configuration and plugin contributions. Doctor reports missing files and drift. The architecture flag scans for cross-layer imports and I/O in domain code.

## Generate features

```sh
bun run vern generate service inventory --fields sku:string,stock:number --apply
bun run vern generate app warehouse --links inventory --apply
bun run vern generate role stockist --permissions warehouse:open,inventory:read --apply
bun run vern grant stockist --permissions inventory:create --apply
```

Use `link APP SERVICE` for existing screens and services. [Dim imports](/en/dim/) can produce several declarations in one operation.

## Plugins and upgrades

| Command | Purpose |
| --- | --- |
| `add ID` | Activate a local manifest |
| `remove ID` | Remove contributions and preserve source |
| `sync` | Reconcile files with declarations |
| `upgrade --offline` | Review migrations with the installed CLI |
| `review PACKAGE --to VERSION` | Inspect package contents and integrity |

Checkpoint Git and back up the database before upgrading. Recheck with `bun run check`, `bun run test` and `bun run build`.
