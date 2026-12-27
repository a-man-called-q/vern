import { main } from "@vernjs/cli"
export const createVern = (args: string[]) => main(["init", ...args])
