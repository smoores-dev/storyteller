import { randomUUID } from "node:crypto"
import { type FileHandle, mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { Epub } from "@storyteller/epub"

import {
  type TestDbContext,
  seedBooks,
  setupTestDb,
} from "@/__tests__/harness/testDb"
import { GET } from "@/app/api/books/[bookId]/synced/route"

const { openedFiles } = vi.hoisted(() => ({
  openedFiles: [] as { path: string; file: FileHandle }[],
}))

vi.mock("node:fs/promises", async (importOriginal) => {
  const fs = await importOriginal<typeof import("node:fs/promises")>()
  return {
    ...fs,
    open: async (...args: Parameters<typeof fs.open>) => {
      const file = await fs.open(...args)
      openedFiles.push({ path: String(args[0]), file })
      return file
    },
  }
})

let ctx!: TestDbContext
let token!: string
let root!: string
let readaloud!: string
let bookId!: string

beforeEach(async () => {
  ctx = setupTestDb()

  const permission = await ctx.db
    .insertInto("userPermission")
    .values({ bookRead: true, bookDownload: true })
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

  root = await mkdtemp(join(tmpdir(), "storyteller-synced-route-"))
  readaloud = join(root, "book.epub")
  using epub = await Epub.create(readaloud, {
    title: "Moby Dick",
    language: new Intl.Locale("en"),
    identifier: "urn:isbn:9780142437247",
  })
  await epub.saveAndClose()
  bookId = seedBooks(ctx, [{ title: "Moby Dick", readaloud }])[0] as string
  openedFiles.length = 0
})

afterEach(async () => {
  ctx[Symbol.dispose]()
  await rm(root, { recursive: true, force: true })
})

async function download(range?: string) {
  const response = await GET(
    new NextRequest(`http://localhost/api/books/${bookId}/synced`, {
      headers: {
        Authorization: `Bearer ${token}`,
        ...(range && { Range: range }),
      },
    }),
    { params: Promise.resolve({ bookId }) },
  )
  return response as Response
}

async function expectClosed() {
  await vi.waitFor(() => {
    const fds = openedFiles
      .filter(({ path }) => path === readaloud)
      .map(({ file }) => file.fd)
    expect(fds.length).toBeGreaterThan(0)
    expect(fds.every((fd) => fd === -1)).toBe(true)
  })
}

describe("GET /api/books/:bookId/synced", () => {
  it("downloads the readaloud", async () => {
    const response = await download()

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("application/epub+zip")
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="Moby Dick.epub"',
    )
    const body = Buffer.from(await response.arrayBuffer())
    expect(body.equals(await readFile(readaloud))).toBe(true)
    await expectClosed()
  })

  it("resumes a download", async () => {
    const response = await download("bytes=100-")

    expect(response.status).toBe(206)
    const body = Buffer.from(await response.arrayBuffer())
    expect(body.equals((await readFile(readaloud)).subarray(100))).toBe(true)
    await expectClosed()
  })

  it.each([
    ["a backwards range", "bytes=5-2", 200],
    ["resuming a finished download", "bytes=1000000-", 416],
  ])("closes the file after %s", async (_, range, status) => {
    const response = await download(range)
    await response.arrayBuffer()

    expect(response.status).toBe(status)
    await expectClosed()
  })
})
