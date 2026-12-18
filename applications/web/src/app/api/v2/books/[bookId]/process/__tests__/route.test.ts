import { randomUUID } from "node:crypto"

import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  type TestDbContext,
  seedBooks,
  setupTestDb,
} from "@/__tests__/harness/testDb"
import { POST } from "@/app/api/v2/books/[bookId]/process/route"
import { enqueueBookAlign } from "@/work/distributor"

vi.mock("@/work/distributor", () => ({
  enqueueBookAlign: vi.fn(),
  cancelProcessing: vi.fn(),
}))

let ctx!: TestDbContext
let bookUuid!: string

const requested = {
  ctcModel: "mms",
  language: "nl",
  ctcServerUrl: "https://elsewhere.example",
  ctcServerApiKey: "request-key",
  openAiBaseUrl: "https://elsewhere.example/v1",
  openAiApiKey: "request-openai-key",
  notASetting: true,
}

async function sessionWith(permissions: {
  bookProcess: boolean
  settingsUpdate: boolean
}) {
  const permission = await ctx.db
    .insertInto("userPermission")
    .values(permissions)
    .returning("uuid as uuid")
    .executeTakeFirstOrThrow()

  const username = randomUUID()
  const user = await ctx.db
    .insertInto("user")
    .values({
      username,
      name: username,
      email: `${username}@example.com`,
      userPermissionUuid: permission.uuid,
    })
    .returning("id as id")
    .executeTakeFirstOrThrow()

  const sessionToken = randomUUID()
  await ctx.db
    .insertInto("session")
    .values({
      userId: user.id,
      sessionToken,
      expires: new Date(Date.now() + 60_000),
    })
    .execute()

  return sessionToken
}

function processRequest(token: string) {
  return POST(
    new NextRequest(`http://localhost/api/v2/books/${bookUuid}/process`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ config: requested }),
    }),
    { params: Promise.resolve({ bookId: bookUuid }) },
  )
}

beforeEach(() => {
  ctx = setupTestDb()
  bookUuid = seedBooks(ctx, [
    { title: "Book", ebook: "/books/book.epub", audiobook: "/books/book.m4b" },
  ])[0] as string
})

afterEach(() => {
  vi.mocked(enqueueBookAlign).mockClear()
  ctx[Symbol.dispose]()
})

describe("POST /api/v2/books/:bookId/process", () => {
  it("passes on only tuning keys for a caller without settingsUpdate", async () => {
    const token = await sessionWith({
      bookProcess: true,
      settingsUpdate: false,
    })

    const response = await processRequest(token)

    expect(response?.status).toBe(204)
    expect(enqueueBookAlign).toHaveBeenCalledWith(bookUuid, false, {
      ctcModel: "mms",
      language: "nl",
    })
  })

  it("lets a settingsUpdate holder choose endpoints but never credentials", async () => {
    const token = await sessionWith({ bookProcess: true, settingsUpdate: true })

    const response = await processRequest(token)

    expect(response?.status).toBe(204)
    expect(enqueueBookAlign).toHaveBeenCalledWith(bookUuid, false, {
      ctcModel: "mms",
      language: "nl",
      ctcServerUrl: "https://elsewhere.example",
    })
  })
})
