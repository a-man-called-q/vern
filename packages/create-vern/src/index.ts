import { main } from "@vernjs/cli"
import { resolve } from "node:path"
export const createVern = (args: string[]) =>
  main(["init", ...args], resolve(import.meta.dir, "../starters"))
