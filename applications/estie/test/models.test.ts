import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { afterEach, describe, expect, it, vi } from "vitest"

import { CTC_MODEL_PACKAGES } from "@storyteller/ghost-story/constants"

import { listModels } from "../src/commands/models/run.ts"

const temporaryDirectories: string[] = []

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe("models list", () => {
  it("marks installed packages and lists the other variants", async () => {
    const modelDir = await mkdtemp(join(tmpdir(), "estie-models-test-"))
    temporaryDirectories.push(modelDir)
    const model = CTC_MODEL_PACKAGES.fp32
    const entryFile = join(modelDir, model.subdir, model.entryFile)
    await mkdir(dirname(entryFile), { recursive: true })
    await writeFile(entryFile, "model")

    const lines: string[] = []
    vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
      lines.push(args.join(" "))
    })

    listModels(modelDir)

    expect(lines).toContain("Available CTC models:")
    expect(lines).toContain("    fp32: installed")
    expect(lines).toContain("    fp16: not installed")
    expect(lines).toContain("    mlx: not installed")
    expect(lines.some((line) => line.startsWith("  quartznet15x5 ("))).toBe(
      true,
    )
  })
})
