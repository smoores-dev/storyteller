import assert from "node:assert"
import { randomUUID } from "node:crypto"
import { mkdir, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { emissionFilestem, listAudiobookFiles } from "../audiobookFiles.ts"

const outputRoot = join("src", "__fixtures__", "__output__")

async function makeAudiobookDir(name: string) {
  const dir = join(outputRoot, name, randomUUID())
  await mkdir(dir, { recursive: true })
  return dir
}

async function cleanup(dir: string) {
  await rm(dir, { recursive: true, force: true })
}

describe("listAudiobookFiles", () => {
  it("lists audio files recursively in numeric order", async () => {
    const dir = await makeAudiobookDir("list-order")
    try {
      await mkdir(join(dir, "CD1"), { recursive: true })
      await mkdir(join(dir, "CD2"), { recursive: true })
      await writeFile(join(dir, "CD1", "track10.mp3"), "")
      await writeFile(join(dir, "CD1", "track2.mp3"), "")
      await writeFile(join(dir, "CD2", "track1.mp3"), "")
      await writeFile(join(dir, "notes.txt"), "")

      assert.deepStrictEqual(await listAudiobookFiles(dir), [
        join("CD1", "track2.mp3"),
        join("CD1", "track10.mp3"),
        join("CD2", "track1.mp3"),
      ])
    } finally {
      await cleanup(dir)
    }
  })

  it("orders a name before longer names that extend it", async () => {
    const dir = await makeAudiobookDir("stem-order")
    try {
      await writeFile(join(dir, "Dune.Epilogue.mp3"), "")
      await writeFile(join(dir, "Dune.mp3"), "")

      expect(await listAudiobookFiles(dir)).toEqual([
        "Dune.mp3",
        "Dune.Epilogue.mp3",
      ])
    } finally {
      await cleanup(dir)
    }
  })

  it("ignores hidden files", async () => {
    const dir = await makeAudiobookDir("hidden")
    try {
      await mkdir(join(dir, ".hidden"), { recursive: true })
      await mkdir(join(dir, "@eaDir"), { recursive: true })
      await writeFile(join(dir, ".track01.mp3"), "")
      await writeFile(join(dir, ".hidden", "track.mp3"), "")
      await writeFile(join(dir, "@eaDir", "track.mp3"), "")
      await writeFile(join(dir, "track01.mp3"), "")

      assert.deepStrictEqual(await listAudiobookFiles(dir), [
        join("track01.mp3"),
      ])
    } finally {
      await cleanup(dir)
    }
  })

  it("ignores archives while audio files are present", async () => {
    const dir = await makeAudiobookDir("archive-with-audio")
    try {
      await mkdir(join(dir, "CD1"), { recursive: true })
      await writeFile(join(dir, "track01.mp3"), "")
      await writeFile(join(dir, "disc.zip"), "")
      await writeFile(join(dir, "CD1", "extra.zip"), "")

      assert.deepStrictEqual(await listAudiobookFiles(dir), [
        join("track01.mp3"),
      ])
    } finally {
      await cleanup(dir)
    }
  })

  it("fails with an extraction hint when only archives are present", async () => {
    const dir = await makeAudiobookDir("archive-only")
    try {
      await mkdir(join(dir, "CD1"), { recursive: true })
      await writeFile(join(dir, "disc.zip"), "")
      await writeFile(join(dir, "CD1", "extra.zip"), "")

      await assert.rejects(
        () => listAudiobookFiles(dir),
        (error: unknown) => {
          assert.ok(error instanceof Error)
          assert.match(error.message, /no audio files/i)
          assert.match(error.message, /disc\.zip/)
          assert.match(error.message, /extra\.zip/)
          assert.match(error.message, /Extract the archive/)
          return true
        },
      )
    } finally {
      await cleanup(dir)
    }
  })

  it("ignores hidden archives", async () => {
    const dir = await makeAudiobookDir("hidden-archive")
    try {
      await writeFile(join(dir, ".disc.zip"), "")
      await writeFile(join(dir, "track01.mp3"), "")

      assert.deepStrictEqual(await listAudiobookFiles(dir), [
        join("track01.mp3"),
      ])
    } finally {
      await cleanup(dir)
    }
  })

  it("skips excluded files", async () => {
    const dir = await makeAudiobookDir("excluded")
    try {
      await mkdir(join(dir, "CD1"), { recursive: true })
      await writeFile(join(dir, "CD1", "track1.mp3"), "")
      await writeFile(join(dir, "track2.mp3"), "")

      assert.deepStrictEqual(
        await listAudiobookFiles(dir, {
          excludePaths: [join(dir, "track2.mp3")],
        }),
        [join("CD1", "track1.mp3")],
      )
    } finally {
      await cleanup(dir)
    }
  })

  it("resolves exclusions against the listing directory", async () => {
    const dir = await makeAudiobookDir("excluded-relative")
    try {
      await writeFile(join(dir, "track1.mp3"), "")
      await writeFile(join(dir, "track2.mp3"), "")

      assert.deepStrictEqual(
        await listAudiobookFiles(dir, {
          excludePaths: [join(process.cwd(), dir, "track1.mp3")],
        }),
        [join("track2.mp3")],
      )
    } finally {
      await cleanup(dir)
    }
  })

  it("excludes everything underneath a directory exclusion", async () => {
    const dir = await makeAudiobookDir("excluded-directory")
    try {
      await mkdir(join(dir, "CD1"), { recursive: true })
      await mkdir(join(dir, "CD2"), { recursive: true })
      await writeFile(join(dir, "CD1", "track1.mp3"), "")
      await writeFile(join(dir, "CD2", "track2.mp3"), "")
      await writeFile(join(dir, "track3.mp3"), "")

      assert.deepStrictEqual(
        await listAudiobookFiles(dir, {
          excludePaths: [join(dir, "CD1")],
        }),
        [join("CD2", "track2.mp3"), join("track3.mp3")],
      )
    } finally {
      await cleanup(dir)
    }
  })

  it("does not report excluded archives in the empty-listing error", async () => {
    const dir = await makeAudiobookDir("excluded-zip")
    try {
      await writeFile(join(dir, "disc.zip"), "")

      await assert.rejects(
        () =>
          listAudiobookFiles(dir, {
            excludePaths: [join(dir, "disc.zip")],
          }),
        (error: unknown) => {
          assert.ok(error instanceof Error)
          assert.match(error.message, /no audio files/i)
          assert.doesNotMatch(error.message, /archive/i)
          return true
        },
      )
    } finally {
      await cleanup(dir)
    }
  })

  it("fails when no audio files are found", async () => {
    const dir = await makeAudiobookDir("empty")
    try {
      await writeFile(join(dir, "notes.txt"), "")

      await assert.rejects(
        () => listAudiobookFiles(dir),
        (error: unknown) => {
          assert.ok(error instanceof Error)
          assert.match(error.message, /no audio files/i)
          assert.doesNotMatch(error.message, /archive/i)
          return true
        },
      )
    } finally {
      await cleanup(dir)
    }
  })
})

describe("emissionFilestem", () => {
  it("keeps flat basenames unchanged", () => {
    assert.strictEqual(emissionFilestem("track01.mp3"), "track01")
    assert.strictEqual(emissionFilestem("track.01.mp3"), "track.01")
  })

  it("keeps the directory structure so nested basenames stay distinct", () => {
    assert.strictEqual(
      emissionFilestem(join("CD1", "track01.mp3")),
      join("CD1", "track01"),
    )
    assert.notStrictEqual(
      emissionFilestem(join("CD1", "track01.mp3")),
      emissionFilestem(join("CD2", "track01.mp3")),
    )
    assert.notStrictEqual(
      emissionFilestem(join("CD1", "track01.mp3")),
      emissionFilestem("CD1_track01.mp3"),
    )
  })
})
