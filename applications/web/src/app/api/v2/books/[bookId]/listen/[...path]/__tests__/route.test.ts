import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { promisify } from "node:util"

import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  type TestDbContext,
  seedBooks,
  setupTestDb,
} from "@/__tests__/harness/testDb"
import { GET } from "@/app/api/v2/books/[bookId]/listen/[...path]/route"
import { getProcessedAudioFilepath } from "@/assets/paths"
import { type Book, getBook } from "@/database/books"
import { type UUID } from "@/uuid"

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: () => undefined,
}))

const execFileAsync = promisify(execFile)

let ctx!: TestDbContext
let token!: string
let root!: string

beforeEach(async () => {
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

  root = await mkdtemp(join(tmpdir(), "storyteller-listen-route-"))
})

afterEach(async () => {
  ctx[Symbol.dispose]()
  await rm(root, { recursive: true, force: true })
})

async function listen(bookId: UUID, path: string) {
  const response = await GET(
    new NextRequest(`http://localhost/api/v2/books/${bookId}/listen/${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    { params: Promise.resolve({ bookId, path: [path] }) },
  )
  return response as Response
}

async function createChapteredAudiobook() {
  await writeFile(
    join(root, "chapters.txt"),
    [
      ";FFMETADATA1",
      ...[0, 1].flatMap((chapter) => [
        "[CHAPTER]",
        "TIMEBASE=1/1",
        `START=${chapter}`,
        `END=${chapter + 1}`,
      ]),
    ].join("\n"),
  )
  const directory = join(root, "audio")
  await mkdir(directory)
  await execFileAsync("ffmpeg", [
    "-nostdin",
    "-f",
    "lavfi",
    "-i",
    "sine=duration=2",
    "-i",
    join(root, "chapters.txt"),
    "-map_chapters",
    "1",
    "-c:a",
    "aac",
    join(directory, "book.m4b"),
  ])
  return directory
}

describe("GET /api/v2/books/:bookId/listen/*", () => {
  it("cuts a chapter again when an earlier cut left it empty", async () => {
    const audiobook = await createChapteredAudiobook()
    const bookId = seedBooks(ctx, [
      { title: "Moby Dick", audiobook },
    ])[0] as UUID
    const chapter = getProcessedAudioFilepath(
      (await getBook(bookId)) as Book,
      "00001-00001.mp3",
    )
    await mkdir(dirname(chapter), { recursive: true })
    await writeFile(chapter, "")

    const response = await listen(bookId, "00001-00001.mp3")

    expect(response.status).toBe(200)
    const body = await response.arrayBuffer()
    expect(body.byteLength).toBeGreaterThan(0)
    expect(body.byteLength).toBe((await stat(chapter)).size)
  })
})
