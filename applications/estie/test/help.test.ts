import { execFile } from "node:child_process"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

import { expect, it } from "vitest"

const execFileAsync = promisify(execFile)

it("runs --help without loading onnxruntime-node", async () => {
  const packageDir = fileURLToPath(new URL("../", import.meta.url))
  const { stdout } = await execFileAsync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--conditions=@storyteller",
      "--experimental-loader",
      fileURLToPath(new URL("./block-onnxruntime.mjs", import.meta.url)),
      fileURLToPath(new URL("../src/bin.ts", import.meta.url)),
      "--help",
    ],
    {
      cwd: packageDir,
      env: { ...process.env, NO_COLOR: "1" },
    },
  )

  expect(stdout).toContain("estie")
  expect(stdout).toContain("full alignment pipeline")
})
