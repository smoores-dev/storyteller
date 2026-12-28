import { randomUUID } from "node:crypto"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  type TestDbContext,
  seedBooks,
  setupTestDb,
} from "@/__tests__/harness/testDb"
import { GET } from "@/app/api/v3/books/[bookId]/progress/route"
import { CHAPTER_1, buildEpub } from "@/progress/__tests__/fixtures"
import { type UUID } from "@/uuid"

let ctx!: TestDbContext
let dir!: string
let token!: string
let userId!: UUID
let bookUuid!: UUID

beforeEach(async () => {
  ctx = setupTestDb()
  dir = await mkdtemp(join(tmpdir(), "storyteller-v3-progress-route-"))
  const ebook = await buildEpub(join(dir, "ebook"))

  const permission = await ctx.db
    .insertInto("userPermission")
    .values({ bookRead: true })
    .returning("uuid as uuid")
    .executeTakeFirstOrThrow()
  const user = await ctx.db
    .insertInto("user")
    .values({
      username: "reader",
      name: "Reader",
      email: "reader@example.com",
      userPermissionUuid: permission.uuid,
    })
    .returning("id as id")
    .executeTakeFirstOrThrow()
  userId = user.id

  token = randomUUID()
  await ctx.db
    .insertInto("session")
    .values({
      userId,
      sessionToken: token,
      expires: new Date(Date.now() + 60_000),
    })
    .execute()

  ;[bookUuid] = seedBooks(ctx, [{ title: "Ebook only", ebook }]) as [UUID]

  ctx.sqlite
    .prepare(
      `INSERT INTO position (user_id, book_uuid, locator, timestamp) VALUES (?, ?, ?, ?)`,
    )
    .run(
      userId,
      bookUuid,
      JSON.stringify({
        href: CHAPTER_1,
        type: "application/xhtml+xml",
        locations: { charOffset: 0 },
      }),
      Date.now(),
    )
})

afterEach(async () => {
  ctx[Symbol.dispose]()
  await rm(dir, { recursive: true, force: true })
})

describe("GET /api/v3/books/:bookId/progress", () => {
  it("returns 404 when a v2 position has no progress in the requested format", async () => {
    const response = (await GET(
      new NextRequest(
        `http://localhost/api/v3/books/${bookUuid}/progress?format=audiobook`,
        { headers: { Authorization: `Bearer ${token}` } },
      ),
      { params: Promise.resolve({ bookId: bookUuid }) },
    )) as Response

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ message: "No progression found" })
  })
})
