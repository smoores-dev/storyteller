import { randomUUID } from "node:crypto"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"

import type Piscina from "piscina"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { setupTestDb, type TestDbContext } from "@/__tests__/harness/testDb"
import { exist, renameBookAssets } from "@/assets/fs"
import {
  getInternalAudioDirectory,
  getInternalBookDirectory,
} from "@/assets/paths"
import { createBook, getBookOrThrow, updateBook } from "@/database/books"
import { getUnreferencedImages, insertImage } from "@/database/images"
import {
  type Job,
  createJob,
  getDisplayJobs,
  getJobs,
  replaceTranscodeSuffix,
  updateJob,
} from "@/database/jobs"
import { writeImageBlob } from "@/images/store"
import { type UUID } from "@/uuid"
import type writeMetadataToFiles from "@/writeToFiles/fileWriteWorker"
import {
  FileUpdateConfigSchema,
  queueWritesToFiles,
} from "@/writeToFiles/queue"

const writes = vi.hoisted(() => ({
  run: vi.fn<typeof writeMetadataToFiles>(),
}))
globalThis.fileWritePiscina = { run: writes.run } as unknown as Piscina

const { pump, reorderJobs } = await import("@/work/distributor")

const written = { failures: [] as string[], relations: {} }

const transcodeConfig = {
  strategy: "skip",
  codec: "libopus",
  bitrate: null,
  suffix: "_transcoded",
  parallelism: 1,
} as const

let ctx!: TestDbContext
let bookUuid!: UUID
let title!: string
const cleanup: string[] = []

async function settled() {
  await vi.waitFor(async () => {
    const pending = (await fileJobs()).filter((job) => job.status !== "ERROR")
    expect(pending).toEqual([])
    expect(globalThis.jobControllers?.size).toBe(0)
  })
}

async function fileJobs(): Promise<Job[]> {
  return (await getJobs()).filter((job) => job.type === "book_update_files")
}

async function occupyLane(uuid: UUID): Promise<() => void> {
  const job = await createJob({
    type: "book_transcode",
    bookUuid: uuid,
    restart: false,
    config: transcodeConfig,
    position: 0,
  })
  await updateJob(job.uuid, { status: "RUNNING" })
  globalThis.jobControllers?.set(job.uuid, new AbortController())
  return () => {
    globalThis.jobControllers?.delete(job.uuid)
    globalThis.wakeJobQueue?.()
  }
}

beforeEach(async () => {
  ctx = setupTestDb()
  globalThis.jobQueueStarted = false
  writes.run.mockReset().mockResolvedValue(written)
  title = `File updates ${randomUUID()}`
  bookUuid = (await createBook({ title, assetDir: title })).uuid
})

afterEach(async () => {
  await settled()
  ctx[Symbol.dispose]()
  for (const dir of cleanup.splice(0)) {
    await rm(dir, { recursive: true, force: true })
  }
})

it("writes metadata and leaves nothing behind", async () => {
  await queueWritesToFiles(bookUuid)
  await settled()

  expect(writes.run).toHaveBeenCalledTimes(1)
  expect(await fileJobs()).toEqual([])
})

it("keeps a write queued until the running job is done", async () => {
  const release = await occupyLane(bookUuid)
  await queueWritesToFiles(bookUuid)
  await queueWritesToFiles(bookUuid)

  expect(await fileJobs()).toHaveLength(1)
  expect(writes.run).not.toHaveBeenCalled()
  expect((await getDisplayJobs({ type: "active" })).map((j) => j.type)).toEqual(
    ["book_transcode"],
  )

  release()
  await vi.waitFor(() => {
    expect(writes.run).toHaveBeenCalledTimes(1)
  })
})

it("queues another write when one is already running", async () => {
  const first = Promise.withResolvers<typeof written>()
  writes.run.mockReturnValueOnce(first.promise)
  await queueWritesToFiles(bookUuid)
  await vi.waitFor(() => {
    expect(writes.run).toHaveBeenCalledTimes(1)
  })

  await queueWritesToFiles(bookUuid)
  expect((await fileJobs()).map((job) => job.status).toSorted()).toEqual([
    "QUEUED",
    "RUNNING",
  ])

  first.resolve(written)
  await vi.waitFor(() => {
    expect(writes.run).toHaveBeenCalledTimes(2)
  })
})

it("resumes only file updates until the queue is started", async () => {
  const interrupted = await createJob({
    type: "book_update_files",
    bookUuid,
    restart: false,
    config: FileUpdateConfigSchema.parse({ metadata: true }),
    position: 0,
  })
  await updateJob(interrupted.uuid, { status: "RUNNING" })
  const transcode = await createJob({
    type: "book_transcode",
    bookUuid,
    restart: false,
    config: transcodeConfig,
    position: 0,
  })

  globalThis.wakeJobQueue?.()
  await settled()

  expect(writes.run).toHaveBeenCalledTimes(1)
  expect((await getJobs()).map((job) => [job.uuid, job.status])).toEqual([
    [transcode.uuid, "QUEUED"],
  ])

  await pump()
  await vi.waitFor(async () => {
    expect((await getJobs())[0]?.status).toBe("DONE")
  })
})

it("shows a failed write and retries it with the next edit", async () => {
  writes.run.mockResolvedValueOnce({
    failures: ["ebook: broken"],
    relations: {},
  })
  await queueWritesToFiles(bookUuid)
  await settled()

  expect(
    (await getDisplayJobs({ type: "finished" })).map((job) => job.error),
  ).toEqual(["ebook: broken"])

  await queueWritesToFiles(bookUuid)
  await settled()
  expect(await fileJobs()).toEqual([])
})

it("writes the chosen cover and protects it while it is queued", async () => {
  const sha256 = randomUUID()
  await writeImageBlob(sha256, Buffer.from("cover"))
  const image = await insertImage({
    sha256,
    mimeType: "image/png",
    width: 1,
    height: 1,
    byteSize: 5,
    sourceName: "cover.png",
  })
  const release = await occupyLane(bookUuid)
  await queueWritesToFiles(bookUuid, { text: image })
  await queueWritesToFiles(bookUuid)
  expect(await getUnreferencedImages()).toEqual([])

  release()
  await vi.waitFor(() => {
    expect(writes.run).toHaveBeenCalledTimes(1)
  })
  expect(writes.run).toHaveBeenCalledWith({
    bookUuid,
    textCover: { sha256, name: "cover.png", mimeType: "image/png" },
    audioCover: null,
  })
})

it("defers moving the folder while a job uses it", async () => {
  const before = await getBookOrThrow(bookUuid)
  const audioDir = getInternalAudioDirectory(before)
  await mkdir(audioDir, { recursive: true })
  await writeFile(join(audioDir, "book.mp3"), "audio")
  await updateBook(bookUuid, null, { audiobook: { filepath: audioDir } })
  cleanup.push(getInternalBookDirectory(before))

  const release = await occupyLane(bookUuid)
  const renamed = await updateBook(bookUuid, { title: `${title} renamed` })
  expect(renamed.assetDir).toBe(title)
  expect(await exist(audioDir)).toBe(true)

  release()
  await vi.waitFor(async () => {
    expect((await getBookOrThrow(bookUuid)).assetDir).toBe(`${title} renamed`)
  })
  const after = await getBookOrThrow(bookUuid)
  cleanup.push(getInternalBookDirectory(after))
  expect(after.audiobook?.filepath).toBe(getInternalAudioDirectory(after))
  expect(
    await readFile(join(getInternalAudioDirectory(after), "book.mp3"), "utf8"),
  ).toBe("audio")
  expect(await exist(audioDir)).toBe(false)
})

it("finishes a folder move that was interrupted before it was saved", async () => {
  const before = await getBookOrThrow(bookUuid)
  const target = {
    ...before,
    title: `${title} moved`,
    assetDir: `${title} moved`,
  }
  const audioDir = getInternalAudioDirectory(target)
  await mkdir(audioDir, { recursive: true })
  cleanup.push(getInternalBookDirectory(target))
  await updateBook(bookUuid, null, {
    audiobook: { filepath: getInternalAudioDirectory(before) },
  })
  const current = await getBookOrThrow(bookUuid)

  const after = await renameBookAssets(current, {
    ...current,
    title: target.title,
  })

  expect(after.assetDir).toBe(target.assetDir)
  expect(after.audiobook?.filepath).toBe(audioDir)
})

it("does not interrupt a file update when the queue is reordered", async () => {
  const write = Promise.withResolvers<typeof written>()
  writes.run.mockReturnValueOnce(write.promise)
  await queueWritesToFiles(bookUuid)
  const other = (await createBook({ title: "Other" })).uuid
  const jobs = []
  for (const uuid of [bookUuid, other]) {
    jobs.push(
      await createJob({
        type: "book_transcode",
        bookUuid: uuid,
        restart: false,
        config: transcodeConfig,
        position: jobs.length,
      }),
    )
  }

  await reorderJobs(jobs.map((job) => job.uuid).toReversed())

  const [controller] = globalThis.jobControllers?.values() ?? []
  expect(controller?.signal.aborted).toBe(false)
  write.resolve(written)
  await vi.waitFor(async () => {
    expect((await getJobs()).map((job) => job.status)).toEqual(["DONE", "DONE"])
  })
})

it("gives waiting transcodes the new suffix", async () => {
  await createJob({
    type: "book_transcode",
    bookUuid,
    restart: false,
    config: transcodeConfig,
    position: 0,
  })

  expect(await replaceTranscodeSuffix("_transcoded", "_opus")).toEqual([
    bookUuid,
  ])
  expect((await getJobs())[0]?.config).toMatchObject({ suffix: "_opus" })
})

it("keeps the new fingerprints when part of a write fails", async () => {
  await updateBook(bookUuid, null, {
    ebook: { filepath: "/library/book.epub" },
  })
  writes.run.mockResolvedValueOnce({
    failures: ["audiobook: broken"],
    relations: {
      ebook: { filepath: "/library/book.epub", fingerprint: "new" },
    },
  })
  await queueWritesToFiles(bookUuid)
  await settled()

  expect((await getBookOrThrow(bookUuid)).ebook?.fingerprint).toBe("new")
  expect((await fileJobs())[0]?.error).toBe("audiobook: broken")
})
