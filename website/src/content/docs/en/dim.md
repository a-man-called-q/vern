---
title: Dim import
---

Vern can turn a Dim model into application and service declarations. Use compiled JSON to work without installing the Dim CLI.

## Import a purchasing model

Run from a workspace next to `core`. Inspect the preview before adding `--apply`.

```sh
bun run vern generate module ../core/examples/purchasing/model.json
bun run vern generate module ../core/examples/purchasing/model.json --apply
bun run vern generate role buyer --permissions purchasing:open,purchases:read,purchases:create --apply
bun run vern doctor
```

For a `.dim` file, keep `dim.config` beside the entry and make sure `dim parse` is available.

## Type mapping

| Dim | Vern |
| --- | --- |
| `string` | `string` |
| `float` | `number` |
| `bool` | `boolean` |

Each service container needs one nonempty record with required fields. Only direct `call` relationships from apps to services produce links. Optional types, lists, UUIDs and exact decimals are rejected.

## After import

Reimporting an identical model preserves developer source. Removing a model container leaves the workspace declaration intact. Edit `vern.json` and preview subsequent changes with `sync`.
