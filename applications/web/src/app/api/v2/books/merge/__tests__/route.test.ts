import { randomUUID } from "node:crypto"

import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  type TestDbContext,
  seedUser,
  setupTestDb,
} from "@/__tests__/harness/testDb"
import { POST } from "@/app/api/v2/books/merge/route"
import { type UUID } from "@/uuid"

const session = vi.hoisted(() => ({ userId: "" }))

vi.mock("@/auth/auth", () => ({
  withHasPermission:
    () =>
    (handler: (request: NextRequest, context: unknown) => unknown) =>
    (request: NextRequest, context: unknown) =>
      handler(
        Object.assign(request, { auth: { user: { id: session.userId } } }),
        context,
      ),
}))

vi.mock("@/assets/covers", () => ({
  extractAndPersistTextCover: () => Promise.resolve(null),
  extractAndPersistAudioCover: () => Promise.resolve(null),
}))

vi.mock("@/writeToFiles/fileWriteDistributor", () => ({
  queueWritesToFiles: () => Promise.resolve(),
}))

let ctx!: TestDbContext
let otherUserId!: UUID
let books!: string[]
let statuses!: Record<string, string>

beforeEach(() => {
  ctx = setupTestDb()
  session.userId = randomUUID()
  otherUserId = randomUUID()
  seedUser(ctx, session.userId as UUID)
  seedUser(ctx, otherUserId)

  const insertBook = ctx.sqlite.prepare(
    `INSERT INTO book (title, asset_dir) VALUES ('Moby Dick', ?) RETURNING uuid`,
  )
  books = ["Moby Dick", "Moby Dick [audio]"].map(
    (assetDir) => (insertBook.get(assetDir) as { uuid: string }).uuid,
  )
  ctx.sqlite
    .prepare(`INSERT INTO ebook (book_uuid, filepath) VALUES (?, ?)`)
    .run(books[0], "/library/moby-dick.epub")
  ctx.sqlite
    .prepare(`INSERT INTO audiobook (book_uuid, filepath) VALUES (?, ?)`)
    .run(books[1], "/library/moby-dick")

  statuses = Object.fromEntries(
    (
      ctx.sqlite.prepare(`SELECT uuid, name FROM status`).all() as {
        uuid: string
        name: string
      }[]
    ).map(({ uuid, name }) => [name, uuid]),
  )

  const insertStatus = ctx.sqlite.prepare(
    `INSERT INTO book_to_status (book_uuid, status_uuid, user_id) VALUES (?, ?, ?)`,
  )
  for (const book of books) {
    for (const user of [session.userId, otherUserId]) {
      insertStatus.run(book, statuses["To read"], user)
    }
  }
})

afterEach(() => {
  ctx[Symbol.dispose]()
})

function merge(body: unknown) {
  return POST(
    new NextRequest("http://localhost/api/v2/books/merge", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({}) },
  )
}

function bookRows() {
  return ctx.sqlite
    .prepare(
      `SELECT book.uuid, book.subtitle, book.asset_dir AS assetDir, ebook.filepath AS ebook, audiobook.filepath AS audiobook
       FROM book
       LEFT JOIN ebook ON ebook.book_uuid = book.uuid
       LEFT JOIN audiobook ON audiobook.book_uuid = book.uuid`,
    )
    .all() as {
    uuid: string
    subtitle: string | null
    assetDir: string
    ebook: string | null
    audiobook: string | null
  }[]
}

function statusOf(bookUuid: string, userId: string) {
  return (
    ctx.sqlite
      .prepare(
        `SELECT status.name FROM book_to_status JOIN status ON status.uuid = book_to_status.status_uuid WHERE book_uuid = ? AND user_id = ?`,
      )
      .get(bookUuid, userId) as { name: string } | undefined
  )?.name
}

describe("POST /api/v2/books/merge", () => {
  it("accepts what the merge action sends", async () => {
    const response = await merge({
      update: {
        title: "Moby Dick",
        subtitle: "or, The Whale",
        language: "en",
        description: null,
        publicationDate: "1851-10-18T00:00:00.000Z",
        releaseDate: null,
      },
      relations: {
        creators: [
          {
            uuid: randomUUID(),
            name: "Herman Melville",
            fileAs: "Melville, Herman",
            role: "aut",
            createdAt: "2026-01-01 00:00:00",
            updatedAt: "2026-01-01 00:00:00",
          },
        ],
        series: [{ name: "Classics" }],
        collections: [],
        tags: ["sea"],
        status: { statusUuid: statuses["Read"], userId: session.userId },
      },
      from: books,
    })

    expect(response?.status).toBe(200)
    const [merged] = bookRows()
    expect(merged?.subtitle).toBe("or, The Whale")
    expect(merged?.ebook).toBe("/library/moby-dick.epub")
    expect(merged?.audiobook).toBe("/library/moby-dick")
    expect(statusOf(merged?.uuid ?? "", session.userId)).toBe("Read")
  })

  it("ignores file paths, the asset folder and another user's status", async () => {
    const before = bookRows()

    const response = await merge({
      update: { subtitle: "Merged", assetDir: "../../escaped" },
      relations: {
        ebook: { filepath: "/data/storyteller.db" },
        audiobook: { filepath: "/data" },
        readaloud: { filepath: "/data/storyteller.db" },
        status: { statusUuid: statuses["Read"], userId: otherUserId },
        userBookRating: { userId: otherUserId, rating: 1 },
      },
      from: books,
    })

    expect(response?.status).toBe(200)
    const after = bookRows()
    expect(after).toHaveLength(1)
    const [merged] = after
    expect(merged?.subtitle).toBe("Merged")
    expect(merged?.ebook).toBe("/library/moby-dick.epub")
    expect(merged?.audiobook).toBe("/library/moby-dick")
    expect(before.map(({ assetDir }) => assetDir)).toContain(merged?.assetDir)
    expect(statusOf(merged?.uuid ?? "", otherUserId)).toBe("To read")
    expect(statusOf(merged?.uuid ?? "", session.userId)).toBe("Read")
    expect(
      ctx.sqlite.prepare(`SELECT COUNT(*) AS count FROM readaloud`).get(),
    ).toEqual({ count: 0 })
    expect(
      ctx.sqlite
        .prepare(`SELECT COUNT(*) AS count FROM user_book_rating`)
        .get(),
    ).toEqual({ count: 0 })
  })

  it.each([
    ["a body that is not JSON", "{"],
    ["a missing book list", { update: {}, relations: {} }],
    [
      "book ids that are not UUIDs",
      { update: {}, relations: {}, from: ["../x"] },
    ],
    [
      "a status without a UUID",
      { update: {}, relations: { status: { statusUuid: "read" } }, from: [] },
    ],
  ])("rejects %s", async (_, body) => {
    const response = await merge(body)

    expect(response?.status).toBe(400)
    expect(bookRows()).toHaveLength(2)
  })
})
