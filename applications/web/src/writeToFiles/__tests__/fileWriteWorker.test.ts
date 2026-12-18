import { execFile } from "node:child_process"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"

import type Piscina from "piscina"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { getTrackMetadata } from "@storyteller/audiobooks"

import { setupTestDb, type TestDbContext } from "@/__tests__/harness/testDb"
import { fingerprintAudiobookDirectory } from "@/assets/library/fingerprint"
import { createBook, getBookOrThrow } from "@/database/books"
import { getJobs } from "@/database/jobs"
import writeMetadataToFiles from "@/writeToFiles/fileWriteWorker"
import { queueWritesToFiles } from "@/writeToFiles/queue"

globalThis.fileWritePiscina = {
  run: writeMetadataToFiles,
} as unknown as Piscina
await import("@/work/distributor")

const execFileAsync = promisify(execFile)

let ctx!: TestDbContext
let dir!: string

beforeEach(async () => {
  ctx = setupTestDb()
  dir = await mkdtemp(join(tmpdir(), "file-write-"))
})

afterEach(async () => {
  ctx[Symbol.dispose]()
  await rm(dir, { recursive: true, force: true })
})

it("writes tags into the audio and records the new fingerprint", async () => {
  const track = join(dir, "book.mp3")
  await execFileAsync("ffmpeg", [
    "-nostdin",
    "-f",
    "lavfi",
    "-i",
    "sine=duration=1",
    "-c:a",
    "libmp3lame",
    track,
  ])
  const { uuid } = await createBook(
    { title: "Edited title" },
    { audiobook: { filepath: dir } },
  )

  await queueWritesToFiles(uuid)
  await vi.waitFor(
    async () => {
      expect(await getJobs()).toEqual([])
    },
    { timeout: 10_000 },
  )

  expect(JSON.stringify((await getTrackMetadata(track)).tags)).toContain(
    "Edited title",
  )
  const { fingerprint } = await fingerprintAudiobookDirectory(dir)
  expect((await getBookOrThrow(uuid)).audiobook?.fingerprint).toBe(fingerprint)
})

it("reports files it could not update", async () => {
  await writeFile(join(dir, "book.mp3"), "not audio")
  const { uuid } = await createBook(
    { title: "Broken" },
    { audiobook: { filepath: dir } },
  )

  await queueWritesToFiles(uuid)
  await vi.waitFor(
    async () => {
      expect((await getJobs())[0]?.status).toBe("ERROR")
    },
    { timeout: 10_000 },
  )

  expect((await getJobs())[0]?.error).toMatch(/^audiobook: /)
})

it("fails when the chosen cover no longer exists", async () => {
  const { uuid } = await createBook({ title: "Missing cover" })

  await expect(
    writeMetadataToFiles({
      bookUuid: uuid,
      textCover: { sha256: "missing", name: "a.png", mimeType: "image/png" },
      audioCover: null,
    }),
  ).rejects.toThrow("Cover image missing no longer exists")
})
