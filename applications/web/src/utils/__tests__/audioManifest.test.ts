import assert from "node:assert"
import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { cwd } from "node:process"
import { promisify } from "node:util"

import { describe, expect, it } from "vitest"

import { setupTestDb } from "@/__tests__/harness/testDb"
import { addIgnoreRule } from "@/database/importRules"
import {
  createAudiobookManifest,
  isChapterFilename,
} from "@/utils/audioManifest"

const execFileAsync = promisify(execFile)

const FIXTURES = join(
  cwd(),
  "src",
  "__fixtures__",
  "books",
  "audiobooks",
  "moby-dick",
)
const TRACK_1 = join(FIXTURES, "mobydick_001_002_melville.mp3")
const TRACK_2 = join(FIXTURES, "mobydick_001_003_melville.mp3")
const M4B = join(
  cwd(),
  "src",
  "__fixtures__",
  "mpeg4",
  "MobyDickOrTheWhalePart1_librivox.m4b",
)

async function makeManifestDir(name: string): Promise<string> {
  return await mkdtemp(join(tmpdir(), `storyteller-manifest-${name}-`))
}

function manifestHrefs(
  manifest: Awaited<ReturnType<typeof createAudiobookManifest>>,
): string[] {
  return manifest.readingOrder.items.map((link) => link.href)
}

describe("createAudiobookManifest", () => {
  it("lists audio files in nested CD folders with relative hrefs", async () => {
    using _db = setupTestDb()
    const dir = await makeManifestDir("nested")
    try {
      await mkdir(join(dir, "CD1"), { recursive: true })
      await mkdir(join(dir, "CD2"), { recursive: true })
      await copyFile(TRACK_1, join(dir, "CD1", "track01.mp3"))
      await copyFile(TRACK_1, join(dir, "CD2", "track01.mp3"))
      await copyFile(TRACK_2, join(dir, "CD2", "track2.mp3"))
      await copyFile(TRACK_2, join(dir, "CD2", "track10.mp3"))

      const manifest = await createAudiobookManifest(dir, {
        bookId: randomUUID(),
        title: "Nested CD book",
        updatedAt: new Date(),
      })

      assert.deepStrictEqual(manifestHrefs(manifest), [
        "CD1/track01.mp3",
        "CD2/track01.mp3",
        "CD2/track2.mp3",
        "CD2/track10.mp3",
      ])

      const durations = manifest.readingOrder.items.map((link) => link.duration)
      assert.ok(
        durations.every(
          (duration) => typeof duration === "number" && duration > 0,
        ),
        `expected probed durations, got ${JSON.stringify(durations)}`,
      )
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("lists top-level audio files with flat hrefs", async () => {
    using _db = setupTestDb()
    const dir = await makeManifestDir("flat")
    try {
      await copyFile(TRACK_1, join(dir, "track01.mp3"))
      await copyFile(TRACK_2, join(dir, "track02.mp3"))

      const manifest = await createAudiobookManifest(dir, {
        bookId: randomUUID(),
        title: "Flat book",
        updatedAt: new Date(),
      })

      assert.deepStrictEqual(manifestHrefs(manifest), [
        "track01.mp3",
        "track02.mp3",
      ])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("ignores hidden backups when detecting the single-m4b shape", async () => {
    using _db = setupTestDb()
    const dir = await makeManifestDir("hidden-backup")
    try {
      await copyFile(M4B, join(dir, "book.m4b"))
      await copyFile(M4B, join(dir, ".book_backup.m4b"))

      const manifest = await createAudiobookManifest(dir, {
        bookId: randomUUID(),
        title: "Backup book",
        updatedAt: new Date(),
      })

      const hrefs = manifestHrefs(manifest)
      assert.ok(
        hrefs.length > 0,
        "expected chapter links from the m4b manifest",
      )
      assert.ok(
        hrefs.every((href) => isChapterFilename(href)),
        `expected chapter hrefs, got ${JSON.stringify(hrefs)}`,
      )
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("lists a single m4b without chapters as one track", async () => {
    using _db = setupTestDb()
    const dir = await makeManifestDir("chapterless")
    try {
      await execFileAsync("ffmpeg", [
        "-nostdin",
        "-f",
        "lavfi",
        "-i",
        "sine=duration=2",
        "-c:a",
        "aac",
        "-f",
        "mp4",
        join(dir, "my book.m4b"),
      ])

      const manifest = await createAudiobookManifest(dir, {
        bookId: randomUUID(),
        title: "Chapterless book",
        updatedAt: new Date(),
      })

      const [track, ...rest] = manifest.readingOrder.items
      expect(rest).toEqual([])
      expect(track?.href).toBe("my%20book.m4b")
      expect(track?.type).toBe("audio/mp4")
      expect(track?.duration).toBeCloseTo(2, 0)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("leaves import-backed-up originals out of the manifest", async () => {
    using _db = setupTestDb()
    const dir = await makeManifestDir("excluded")
    try {
      await copyFile(TRACK_1, join(dir, "track01.mp3"))
      await copyFile(TRACK_2, join(dir, "track02.mp3"))
      await addIgnoreRule(join(dir, "track01.mp3"), {
        source: "import-backup",
      })

      const manifest = await createAudiobookManifest(dir, {
        bookId: randomUUID(),
        title: "Excluded book",
        updatedAt: new Date(),
      })

      assert.deepStrictEqual(manifestHrefs(manifest), ["track02.mp3"])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
