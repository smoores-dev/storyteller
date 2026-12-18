import { join } from "node:path"

const base = process.env["STORYTELLER_DATA_DIR"]
if (base) {
  process.env["STORYTELLER_DATA_DIR"] = join(
    base,
    `worker-${process.env["VITEST_POOL_ID"] ?? "0"}`,
  )
}
