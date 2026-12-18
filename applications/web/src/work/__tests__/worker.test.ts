import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { promisify } from "node:util"
import { MessageChannel, type MessagePort } from "node:worker_threads"

import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { hashAudioStream } from "@storyteller/align/process"

import { setupTestDb, type TestDbContext } from "@/__tests__/harness/testDb"
import { getEmissionsFilepath } from "@/assets/paths"
import {
  type BookRelationsUpdate,
  type BookUpdate,
  type BookWithRelations,
  createBook,
  updateBook,
} from "@/database/books"
import { ASSETS_DIR } from "@/directories"
import { type UUID } from "@/uuid"
import processBook from "@/work/worker"

const emit = vi.hoisted(() =>
  vi.fn(() => Promise.reject(new Error("transcribing"))),
)

vi.mock("@storyteller/align", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@storyteller/align")>()),
  emit,
  markup: vi.fn(() => Promise.reject(new Error("syncing"))),
}))

const execFileAsync = promisify(execFile)

let ctx!: TestDbContext
let dir!: string
let book!: BookWithRelations
let ports!: { port1: MessagePort; port2: MessagePort }

async function makeAudio(frequency: number) {
  const filepath = join(dir, "book.mp3")
  await execFileAsync("ffmpeg", [
    "-nostdin",
    "-y",
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=${frequency}:duration=1`,
    "-c:a",
    "libmp3lame",
    filepath,
  ])
  return filepath
}

async function sync() {
  const stages: (string | undefined)[] = []
  ports.port2.on(
    "message",
    (message: {
      requestId: UUID
      update: BookUpdate | null
      relations: BookRelationsUpdate
    }) => {
      stages.push(message.relations.readaloud?.currentStage)
      void updateBook(book.uuid, message.update, message.relations).then(
        (updated) => {
          ports.port2.postMessage({
            requestId: message.requestId,
            book: updated,
          })
        },
      )
    },
  )
  await processBook({
    jobUuid: randomUUID(),
    bookUuid: book.uuid,
    restart: "sync",
    config: null,
    excludePaths: [],
    port: ports.port1,
  })
  return stages.at(-1)
}

beforeEach(async () => {
  ctx = setupTestDb()
  ports = new MessageChannel()
  await mkdir(dirname(ASSETS_DIR), { recursive: true })
  dir = await mkdtemp(join(dirname(ASSETS_DIR), "worker-"))
  const filepath = await makeAudio(440)
  book = await createBook(
    { title: `Sync ${randomUUID()}`, language: "en" },
    {
      audiobook: { filepath: dir },
      ebook: { filepath: join(dir, "book.epub") },
    },
  )
  const emissions = getEmissionsFilepath(book)
  await mkdir(emissions, { recursive: true })
  await writeFile(join(emissions, "book.emissions"), "cached")
  await writeFile(
    join(emissions, "book.identity"),
    JSON.stringify({ audioHash: await hashAudioStream(filepath) }),
  )
})

afterEach(async () => {
  ports.port1.close()
  ports.port2.close()
  ctx[Symbol.dispose]()
  vi.clearAllMocks()
  await rm(dir, { recursive: true, force: true })
  await rm(getEmissionsFilepath(book), { recursive: true, force: true })
})

it("syncs with the cached emissions when the audio is unchanged", async () => {
  expect(await sync()).toBe("SYNC_CHAPTERS")
  expect(emit).not.toHaveBeenCalled()
})

it("transcribes again before syncing when the audio was replaced", async () => {
  await makeAudio(880)

  expect(await sync()).toBe("TRANSCRIBE_CHAPTERS")
  expect(emit).toHaveBeenCalledOnce()
})
