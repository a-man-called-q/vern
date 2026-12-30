import { resolve } from "node:path"
const cwd = resolve(process.argv[2] || ".scratch/erp")
const child = Bun.spawn([process.execPath, "src/demo.ts"], {
  cwd,
  stdout: "inherit",
  stderr: "inherit",
})
process.exitCode = await child.exited
