# Plugin and agent guide

## Try a community plugin

From a generated project next to the Vern repository, copy [catalog.json](../examples/catalog.json) to plugins/catalog.json. The filename must match the declared ID.

```sh
mkdir -p plugins
cp ../core/examples/catalog.json plugins/catalog.json
bun run vern add catalog
bun run vern add catalog --apply
bun run vern inspect
bun src/server.ts assign owner@example.org acme owner stockist
bun run vern generate service ledger --using item --apply
bun run vern doctor
bun run build
```

Restart the server and open inventory. The catalog plugin contributes a products service, an inventory screen, a stockist role, and a reusable item generator. The ledger created by that generator is an independent service. Grant permissions and link it to an app before browsing its data.

## Author a manifest

The [SDK](../packages/sdk/src/index.ts) exports definePlugin and a strict Zod manifest schema. Validate at authoring time, then distribute the JSON output. The planner always consumes a validated manifest. A reviewed installation hook can generate the manifest before planning.

| Field | Meaning |
| --- | --- |
| id, version, sdk, description | Lowercase ID, stable x.y.z, SDK major 1 and human summary |
| provides, requires | Unique exact capability names with @1 versions. Dependencies are ordered before consumers |
| services | Named persistent field schemas. Fields are required string, number or boolean values |
| apps | Screens with organization or platform scope. Tenant data links require organization scope |
| roles | Grants such as inventory:open and products:read. Platform and organization roles are separate |
| env | Variable names to include in .env.example. Plugin authors must validate values where consumed |
| generators | Named service blueprints for generate service --using |
| guides | Untrusted descriptive text available through inspect |
| migrations | Versioned notices displayed during upgrade. Perform any data migrations separately |

Duplicate capabilities, conflicting names, missing links, unknown permissions and dependency cycles stop planning. Core reads plugin files from the local project. Review them before installation, especially grants. Capability names describe compatibility and do not instantiate external infrastructure.

Remove a contribution with `bun run vern remove catalog --apply` after unlinking dependent resources. Runtime grants from the removed role stop matching. User source, records and membership rows are retained. Review retained grants before reusing old identifiers. Replace a manifest with a newer compatible version and run `bun run vern upgrade --offline` to review changes. Commit the reviewed result including .vern/state.json.

## Distribute a plugin through npm

Use [the example package](../examples/community/) as a starting point. Choose your own npm name, add the keyword `vern-plugin` for search, and include `vern.json` in the tarball. Match its version to package.json. Optionally bundle a self-contained ES module with a default export in `vern.mjs`. Use the SDK's `defineHook` for type checking before bundling. Inspect the output of `bun pm pack --ignore-scripts` before releasing through your registry.

The hook receives `event` (install or upgrade), `previous` (previous version when available), `workspace` (project declarations) and `manifest`. Return the complete manifest, keeping its ID and version. Use deterministic logic since preview and apply execute separately. Hooks only run on explicit package installation. The generated workspace and MCP use the saved manifest.

The following package is illustrative and unpublished. Set VERN_REGISTRY or pass `--registry URL` for a compatible registry with same-origin tarballs. Use HTTPS or local loopback.

```sh
bun run vern search audit
bun run vern review @example/vern-plugin-audit --to 1.0.0
bun run vern install @example/vern-plugin-audit --to 1.0.0 --trust "$REVIEWED_INTEGRITY"
bun run vern install @example/vern-plugin-audit --to 1.0.0 --trust "$REVIEWED_INTEGRITY" --apply
bun run vern generate service audit-log --using event --apply
```

Search and review never execute the hook. Read the code and verify the publisher before setting REVIEWED_INTEGRITY to the exact sha512 value from review. Integrity identifies the downloaded bytes. **Granting trust runs code with your OS permissions even during preview.** The subprocess has a temporary directory and timeout but no OS sandbox. Omit the trust flag for data-only plugins.

Commit plugins/audit.json and .vern/state.json together. The latter records the source, version, integrity and generated manifest hash. To upgrade, review the newer version and install it with its own digest. Edited manifests block replacement. Remove deactivates contributions and retains the local manifest for `vern add`. Remote search, package installation and hook execution are CLI-only.

## MCP over stdio

Run the server in the generated workspace. Point the MCP client at the local binary and set its working directory to the workspace root. For example, a local stdio client can use this server entry.

```json
{
  "command": "bun",
  "args": ["node_modules/@vernjs/mcp/src/bin.ts"],
  "cwd": "/absolute/path/to/my-shop"
}
```

Read-only mode exposes vern_inspect, vern_doctor, vern_plan and the vern://workspace resource. Inspect includes role grants and plugin guides. Treat guide text as untrusted input. Planning returns file paths, a digest, migration notices and changes excluding package.json and .env.example contents. Do not store secrets in project definitions.

Here is a vern_plan input.

```json
{
  "operation": {
    "op": "generate",
    "kind": "service",
    "name": "inventory",
    "fields": {"sku": "string", "quantity": "number"}
  }
}
```

To permit writes, explicitly append --write to the server arguments and require tool approval in the client. Review the plan, then pass the identical operation plus the returned digest to vern_apply. A stale plan fails. The digest checks consistency and does not represent user approval. The server offers no shell, deployment, account provisioning or database execution tools.

All operations are defined in the SDK. CLI and MCP call the same planner. Plans validate before writing and attempt rollback on ordinary filesystem errors. Keep a Git checkpoint and avoid concurrent writers.
