import assert from "node:assert"
import { randomUUID } from "node:crypto"
import { mkdir, readdir, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"

import { describe, it } from "vitest"

import { pruneStaleOutputs } from "../staleOutputs.ts"

describe("pruneStaleOutputs", () => {
  it("keeps current emissions and prunes stale files", async () => {
    const dir = join(
      "src",
      "__fixtures__",
      "__output__",
      "prune-stale",
      randomUUID(),
    )
    try {
      await mkdir(join(dir, "CD1"), { recursive: true })
      await writeFile(join(dir, "CD1", "track01.emissions"), "")
      await writeFile(join(dir, "CD1", "track01.identity"), "")
      await writeFile(join(dir, "track02.emissions"), "")
      await writeFile(join(dir, "CD1", "stale.emissions"), "")
      await writeFile(join(dir, "CD1", "stale.identity"), "")
      await writeFile(join(dir, "stale.emissions"), "")

      await pruneStaleOutputs(dir, [
        join("CD1", "track01.mp3"),
        join("track02.mp3"),
      ])

      const remaining = (await readdir(dir, { recursive: true })).toSorted(
        (a, b) => a.localeCompare(b),
      )
      assert.deepStrictEqual(remaining, [
        join("CD1"),
        join("CD1", "track01.emissions"),
        join("CD1", "track01.identity"),
        join("track02.emissions"),
      ])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
