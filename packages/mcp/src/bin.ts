#!/usr/bin/env bun
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { server } from "./index"
await server(process.cwd(), process.argv.includes("--write")).connect(new StdioServerTransport())
