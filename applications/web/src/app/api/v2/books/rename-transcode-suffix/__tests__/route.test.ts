import { randomUUID } from "node:crypto"
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { NextRequest } from "next/server"
import { afterEach, describe, expect, it, vi } from "vitest"

import { setupTestDb, type TestDbContext } from "@/__tests__/harness/testDb"
import { POST as renameSuffix } from "@/app/api/v2/books/rename-transcode-suffix/route"
import { getJobs } from "@/database/jobs"
import {
  getTranscodedFiles,
  recordTranscodedFiles,
} from "@/database/transcodedFiles"
import { type UUID } from "@/uuid"
import "@/work/distributor"

let ctx!: TestDbContext
let sessionToken!: string
let scratchDirs: string[] = []

async function insertAdmin() {
  const permission = await ctx.db
    .insertInto("userPermission")
    .values({ bookProcess: true })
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

  sessionToken = randomUUID()
  await ctx.db
    .insertInto("session")
    .values({
      userId: user.id,
      sessionToken,
      expires: new Date(Date.now() + 60_000),
    })
    .execute()

  return user.id
}

async function insertBook(title: string): Promise<UUID> {
  const { uuid } = await ctx.db
    .insertInto("book")
    .values({ title, assetDir: title })
    .returning("uuid as uuid")
    .executeTakeFirstOrThrow()

  return uuid
}

async function makeAudioDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "rename-suffix-"))
  scratchDirs.push(dir)
  return dir
}

async function insertOutput(
  bookUuid: UUID,
  dir: string,
  filepath: string,
  sourceFilepath: string,
): Promise<UUID> {
  const { uuid } = await ctx.db
    .insertInto("audiobook")
    .values({ bookUuid, filepath: dir })
    .returning("uuid as uuid")
    .executeTakeFirstOrThrow()
  await recordTranscodedFiles(uuid, [
    {
      filepath,
      sourceFilepath,
      audioHash: "hash",
      sourceHash: "source-hash",
      codec: "libopus",
      bitrate: null,
    },
  ])
  return uuid
}

function call(token: string | null, body: unknown): NextRequest {
  return new NextRequest(
    "http://localhost/api/v2/books/rename-transcode-suffix",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token !== null && { Authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(body),
    },
  )
}

async function post(body: unknown, token: string | null = sessionToken) {
  const response = await renameSuffix(call(token, body), {
    params: Promise.resolve({}),
  })
  await vi.waitFor(async () => {
    expect(await getJobs()).toEqual([])
  })
  return response
}

async function namesIn(dir: string): Promise<string[]> {
  return (await readdir(dir)).toSorted()
}

afterEach(async () => {
  ctx[Symbol.dispose]()
  for (const dir of scratchDirs) {
    await rm(dir, { recursive: true, force: true })
  }
  scratchDirs = []
})

describe("POST /api/v2/books/rename-transcode-suffix", () => {
  it("renames outputs that carry the old suffix", async () => {
    ctx = setupTestDb()
    await insertAdmin()

    const bookUuid = await insertBook("Book A")
    const dir = await makeAudioDir()
    await writeFile(join(dir, "book.m4a"), "")
    await writeFile(join(dir, "book_transcoded.m4b"), "")
    await insertOutput(bookUuid, dir, "book_transcoded.m4b", "book.m4a")

    const response = await post({
      fromSuffix: "_transcoded",
      toSuffix: "_opus",
    })
    expect(response?.status).toBe(200)
    expect(await response?.json()).toStrictEqual({ queued: 1 })

    expect(await namesIn(dir)).toStrictEqual(["book.m4a", "book_opus.m4b"])
  })

  it("keeps tracking a renamed output as a generated file", async () => {
    ctx = setupTestDb()
    await insertAdmin()

    const bookUuid = await insertBook("Book A")
    const dir = await makeAudioDir()
    await mkdir(join(dir, "CD1"))
    await writeFile(join(dir, "CD1", "book.m4a"), "")
    await writeFile(join(dir, "CD1", "book_transcoded.m4b"), "")
    const audiobookUuid = await insertOutput(
      bookUuid,
      dir,
      join("CD1", "book_transcoded.m4b"),
      join("CD1", "book.m4a"),
    )

    await post({ fromSuffix: "_transcoded", toSuffix: "_opus" })

    const tracked = await getTranscodedFiles(audiobookUuid)
    expect([...tracked.keys()]).toEqual([join("CD1", "book_opus.m4b")])
  })

  it("leaves a file alone when the new name is already taken", async () => {
    ctx = setupTestDb()
    await insertAdmin()

    const bookUuid = await insertBook("Book A")
    const dir = await makeAudioDir()
    await writeFile(join(dir, "book.m4a"), "")
    await writeFile(join(dir, "book_transcoded.m4b"), "old")
    await writeFile(join(dir, "book_opus.m4b"), "existing")
    await insertOutput(bookUuid, dir, "book_transcoded.m4b", "book.m4a")

    const response = await post({
      fromSuffix: "_transcoded",
      toSuffix: "_opus",
    })
    expect(response?.status).toBe(200)
    expect(await response?.json()).toStrictEqual({ queued: 1 })

    expect(await namesIn(dir)).toStrictEqual([
      "book.m4a",
      "book_opus.m4b",
      "book_transcoded.m4b",
    ])
  })

  it("skips outputs that are missing from disk", async () => {
    ctx = setupTestDb()
    await insertAdmin()

    const bookUuid = await insertBook("Book A")
    const dir = await makeAudioDir()
    const audiobookUuid = await insertOutput(
      bookUuid,
      dir,
      "book_transcoded.m4b",
      "book.m4a",
    )

    const response = await post({
      fromSuffix: "_transcoded",
      toSuffix: "_opus",
    })
    expect(response?.status).toBe(200)
    expect(await response?.json()).toStrictEqual({ queued: 1 })

    const tracked = await getTranscodedFiles(audiobookUuid)
    expect([...tracked.keys()]).toEqual(["book_transcoded.m4b"])
  })

  it("ignores files that Storyteller did not create", async () => {
    ctx = setupTestDb()
    await insertAdmin()

    await insertBook("Book A")
    const dir = await makeAudioDir()
    await writeFile(join(dir, "book.m4a"), "")
    await writeFile(join(dir, "book_transcoded.m4b"), "")

    const response = await post({
      fromSuffix: "_transcoded",
      toSuffix: "_opus",
    })
    expect(response?.status).toBe(200)
    expect(await response?.json()).toStrictEqual({ queued: 0 })

    expect(await namesIn(dir)).toStrictEqual([
      "book.m4a",
      "book_transcoded.m4b",
    ])
  })

  it("leaves files alone that were transcoded in place", async () => {
    ctx = setupTestDb()
    await insertAdmin()

    const bookUuid = await insertBook("Book A")
    const dir = await makeAudioDir()
    await writeFile(join(dir, "book_transcoded.m4b"), "")
    await insertOutput(
      bookUuid,
      dir,
      "book_transcoded.m4b",
      ".book_transcoded_backup.m4b",
    )

    const response = await post({
      fromSuffix: "_transcoded",
      toSuffix: "_opus",
    })
    expect(await response?.json()).toStrictEqual({ queued: 0 })
    expect(await namesIn(dir)).toStrictEqual(["book_transcoded.m4b"])
  })

  it("renames outputs for every book", async () => {
    ctx = setupTestDb()
    await insertAdmin()

    const bookA = await insertBook("Book A")
    const bookB = await insertBook("Book B")
    const dirA = await makeAudioDir()
    const dirB = await makeAudioDir()
    await writeFile(join(dirA, "a_transcoded.m4b"), "")
    await writeFile(join(dirB, "b_transcoded.mp3"), "")
    await insertOutput(bookA, dirA, "a_transcoded.m4b", "a.m4a")
    await insertOutput(bookB, dirB, "b_transcoded.mp3", "b.mp3")

    const response = await post({
      fromSuffix: "_transcoded",
      toSuffix: "_opus",
    })
    expect(response?.status).toBe(200)
    expect(await response?.json()).toStrictEqual({ queued: 2 })

    expect(await namesIn(dirA)).toStrictEqual(["a_opus.m4b"])
    expect(await namesIn(dirB)).toStrictEqual(["b_opus.mp3"])
  })

  it("rejects an invalid body", async () => {
    ctx = setupTestDb()
    await insertAdmin()

    const response = await post({ fromSuffix: "_transcoded" })
    expect(response?.status).toBe(400)
  })

  it("rejects suffixes that contain path separators", async () => {
    ctx = setupTestDb()
    await insertAdmin()

    const escaping = await post({ fromSuffix: "_transcoded", toSuffix: "../x" })
    expect(escaping?.status).toBe(400)

    const missing = await post({ fromSuffix: "_transcoded", toSuffix: "a/b" })
    expect(missing?.status).toBe(400)
  })

  it("rejects callers without the bookProcess permission", async () => {
    ctx = setupTestDb()
    await insertAdmin()

    const permission = await ctx.db
      .insertInto("userPermission")
      .values({ bookRead: true })
      .returning("uuid as uuid")
      .executeTakeFirstOrThrow()
    const reader = await ctx.db
      .insertInto("user")
      .values({
        username: "reader",
        name: "reader",
        email: "reader@example.com",
        userPermissionUuid: permission.uuid,
      })
      .returning("id as id")
      .executeTakeFirstOrThrow()
    const readerToken = randomUUID()
    await ctx.db
      .insertInto("session")
      .values({
        userId: reader.id,
        sessionToken: readerToken,
        expires: new Date(Date.now() + 60_000),
      })
      .execute()

    const body = { fromSuffix: "_transcoded", toSuffix: "_opus" }

    const forbidden = await post(body, readerToken)
    expect(forbidden?.status).toBe(403)

    const unauthenticated = await post(body, null)
    expect(unauthenticated?.status).toBe(401)
  })
})
