import { randomUUID } from "node:crypto"
import { copyFile, mkdir, mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { fromBuffer } from "yauzl"

import {
  type TestDbContext,
  seedBooks,
  setupTestDb,
} from "@/__tests__/harness/testDb"
import { GET } from "@/app/api/v2/books/[bookId]/files/route"
import { getBook } from "@/database/books"
import { type UUID } from "@/uuid"

const { afterTasks } = vi.hoisted(() => ({
  afterTasks: [] as (() => unknown)[],
}))

// `after` only works inside a real Next.js request, so collect its callbacks
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => {
    afterTasks.push(task)
  },
}))

const FIXTURE = join(
  import.meta.dirname,
  "../../../../../../../__fixtures__/mpeg4/MobyDickOrTheWhalePart1_librivox.m4b",
)

let ctx!: TestDbContext
let token!: string
let root!: string
let audioDir!: string

beforeEach(async () => {
  afterTasks.length = 0
  ctx = setupTestDb()

  const permission = await ctx.db
    .insertInto("userPermission")
    .values({ bookRead: true })
    .returning("uuid as uuid")
    .executeTakeFirstOrThrow()
  const user = await ctx.db
    .insertInto("user")
    .values({
      username: "reader",
      name: "reader",
      email: "reader@example.com",
      userPermissionUuid: permission.uuid,
    })
    .returning("id as id")
    .executeTakeFirstOrThrow()
  token = randomUUID()
  await ctx.db
    .insertInto("session")
    .values({
      userId: user.id,
      sessionToken: token,
      expires: new Date(Date.now() + 60_000),
    })
    .execute()

  root = await mkdtemp(join(tmpdir(), "storyteller-files-route-"))
  audioDir = join(root, "audio")
  await mkdir(audioDir)
})

afterEach(async () => {
  ctx[Symbol.dispose]()
  await rm(root, { recursive: true, force: true })
})

function seed(files: { audiobook?: string; ebook?: string }) {
  return seedBooks(ctx, [{ title: "Moby Dick", ...files }])[0] as UUID
}

async function download(bookUuid: UUID, format: string) {
  const response = await GET(
    new NextRequest(
      `http://localhost/api/v2/books/${bookUuid}/files?format=${format}`,
      { headers: { Authorization: `Bearer ${token}` } },
    ),
    { params: Promise.resolve({ bookId: bookUuid }) },
  )
  for (const task of afterTasks) await task()
  return response as Response
}

async function isAudiobookMissing(bookUuid: UUID) {
  return (await getBook(bookUuid))?.audiobook?.missing
}

function zipEntryNames(data: Buffer) {
  return new Promise<string[]>((resolve, reject) => {
    fromBuffer(data, (err, zip) => {
      if (err) {
        reject(err)
        return
      }
      const names: string[] = []
      zip.on("entry", (entry: { fileName: string }) => {
        names.push(entry.fileName)
      })
      zip.on("end", () => {
        resolve(names)
      })
      zip.on("error", reject)
    })
  })
}

describe("GET /api/v2/books/:bookId/files", () => {
  it("downloads a single-file audiobook as the file itself", async () => {
    await copyFile(FIXTURE, join(audioDir, "book.m4b"))
    const bookUuid = seed({ audiobook: audioDir })

    const response = await download(bookUuid, "audiobook")

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("audio/mp4")
    const body = Buffer.from(await response.arrayBuffer())
    expect(body.equals(await readFile(FIXTURE))).toBe(true)
    expect(await isAudiobookMissing(bookUuid)).toBe(false)
  })

  it("downloads a multi-file audiobook as a zip", async () => {
    await copyFile(FIXTURE, join(audioDir, "part1.m4b"))
    await copyFile(FIXTURE, join(audioDir, "part2.m4b"))
    const bookUuid = seed({ audiobook: audioDir })

    const response = await download(bookUuid, "audiobook")

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("application/zip")
    const body = Buffer.from(await response.arrayBuffer())
    expect(await zipEntryNames(body)).toEqual(["part1.m4b", "part2.m4b"])
  })

  it("marks the audiobook missing when its folder is gone", async () => {
    const bookUuid = seed({ audiobook: join(root, "deleted") })

    const response = await download(bookUuid, "audiobook")

    expect(response.status).toBe(404)
    expect(await isAudiobookMissing(bookUuid)).toBe(true)
  })

  it("marks the ebook missing when its file is gone", async () => {
    const bookUuid = seed({ ebook: join(root, "deleted.epub") })

    const response = await download(bookUuid, "ebook")

    expect(response.status).toBe(404)
    expect((await getBook(bookUuid))?.ebook?.missing).toBe(true)
  })

  it("does not mark the audiobook missing when only the ebook is gone", async () => {
    await copyFile(FIXTURE, join(audioDir, "book.m4b"))
    const bookUuid = seed({
      audiobook: audioDir,
      ebook: join(root, "deleted.epub"),
    })

    const response = await download(bookUuid, "audiobook-rpf")

    expect(response.status).toBe(500)
    expect(await isAudiobookMissing(bookUuid)).toBe(false)
  })
})
