#!/usr/bin/env node

import { main } from "./main.ts"

main().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
