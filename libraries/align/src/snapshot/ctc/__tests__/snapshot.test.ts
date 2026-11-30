import assert from "node:assert"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { describe, it } from "vitest"

import { listEmissionFilepaths } from "../snapshot.ts"

describe("listEmissionFilepaths", () => {
  it("lists .emissions and legacy .json files, skipping everything else", async () => {
    const dir = await mkdtemp(join(tmpdir(), "storyteller-snapshot-test-"))
    try {
      for (const name of [
        "00001-chapter1.emissions",
        "00001-chapter1.identity",
        "00002-chapter2.json",
        ".DS_Store",
        "._00003-chapter3.emissions",
      ]) {
        await writeFile(join(dir, name), "")
      }

      const filepaths = await listEmissionFilepaths(dir)

      assert.deepStrictEqual(filepaths.toSorted(), [
        join(dir, "00001-chapter1.emissions"),
        join(dir, "00002-chapter2.json"),
      ])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
