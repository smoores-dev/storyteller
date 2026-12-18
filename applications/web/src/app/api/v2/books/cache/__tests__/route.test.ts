import { randomUUID } from "node:crypto"
import { mkdir, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"

import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { setupTestDb, type TestDbContext } from "@/__tests__/harness/testDb"
import { DELETE } from "@/app/api/v2/books/cache/route"
import { exist } from "@/assets/fs"
import { getEmissionsFilepath } from "@/assets/paths"
import { createBook, getBook, updateBook } from "@/database/books"
import { type UUID } from "@/uuid"

let ctx!: TestDbContext
let token!: string
let bookUuid!: UUID
let directory!: string
let emissions!: string

beforeEach(async () => {
  ctx = setupTestDb()
  const permission = await ctx.db
    .insertInto("userPermission")
    .values({ bookProcess: true, bookList: true, bookRead: true })
    .returning("uuid as uuid")
    .executeTakeFirstOrThrow()
  const user = await ctx.db
    .insertInto("user")
    .values({
      username: "admin",
      name: "admin",
      email: "admin@example.com",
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

  const book = await createBook({ title: `Cache ${randomUUID()}` })
  bookUuid = book.uuid
  directory = getEmissionsFilepath(book)
  emissions = join(directory, "book.emissions")
  await mkdir(directory, { recursive: true })
  await writeFile(emissions, "cached")
})

afterEach(async () => {
  ctx[Symbol.dispose]()
  await rm(directory, { recursive: true, force: true })
})

describe("DELETE /api/v2/books/cache", () => {
  it.each([
    ["", false],
    ["?includeEmissions=true", false],
    ["?includeEmissions=false", true],
  ])("with %j keeps emissions and progress: %s", async (query, kept) => {
    await updateBook(bookUuid, null, {
      readaloud: { status: "STOPPED", currentStage: "SYNC_CHAPTERS" },
    })

    const response = await DELETE(
      new NextRequest(`http://localhost/api/v2/books/cache${query}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }),
      { params: Promise.resolve({}) },
    )

    expect(response?.status).toBe(204)
    expect(await exist(emissions)).toBe(kept)
    expect((await getBook(bookUuid))?.readaloud?.currentStage).toBe(
      kept ? "SYNC_CHAPTERS" : undefined,
    )
  })
})
