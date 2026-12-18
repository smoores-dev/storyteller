import { randomUUID } from "node:crypto"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { NextRequest } from "next/server"
import { afterEach, describe, expect, it } from "vitest"

import { setupTestDb, type TestDbContext } from "@/__tests__/harness/testDb"
import { POST as transcodeAll } from "@/app/api/v2/books/transcode-all/route"
import { createJob, getJobs, type Job } from "@/database/jobs"
import { ACTIVE_JOB_STATUSES, type JobStatus } from "@/jobStatuses"
import { type UUID } from "@/uuid"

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

async function insertBook(
  title: string,
  opts: { audiobook?: boolean; missing?: boolean } = {},
): Promise<UUID> {
  const { uuid } = await ctx.db
    .insertInto("book")
    .values({ title, assetDir: title })
    .returning("uuid as uuid")
    .executeTakeFirstOrThrow()

  if (opts.audiobook) {
    const dir = await mkdtemp(join(tmpdir(), "transcode-all-"))
    scratchDirs.push(dir)
    await ctx.db
      .insertInto("audiobook")
      .values({
        bookUuid: uuid,
        filepath: dir,
        missing: opts.missing ?? false,
      })
      .execute()
  }

  return uuid
}

function call(token: string | null): NextRequest {
  return new NextRequest("http://localhost/api/v2/books/transcode-all", {
    method: "POST",
    ...(token !== null && { headers: { Authorization: `Bearer ${token}` } }),
  })
}

async function post(token: string | null = sessionToken) {
  const response = await transcodeAll(call(token), {
    params: Promise.resolve({}),
  })
  expect(response?.status).toBe(200)
  return (await response?.json()) as { enqueued: number; skipped: number }
}

async function waitForJobsToSettle(): Promise<Job[]> {
  for (let attempt = 0; attempt < 600; attempt++) {
    const jobs = await getJobs()
    const active = jobs.filter((job) =>
      (ACTIVE_JOB_STATUSES as readonly JobStatus[]).includes(job.status),
    )
    if (active.length === 0) return jobs
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error("timed out waiting for the transcode jobs to finish")
}

afterEach(async () => {
  ctx[Symbol.dispose]()
  for (const dir of scratchDirs) {
    await rm(dir, { recursive: true, force: true })
  }
  scratchDirs = []
})

describe("POST /api/v2/books/transcode-all", () => {
  it("enqueues a job for every audiobook and ignores books without one", async () => {
    ctx = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "replace",
    })
    await insertAdmin()

    const withAudiobookA = await insertBook("Book A", { audiobook: true })
    const withAudiobookB = await insertBook("Book B", { audiobook: true })
    await insertBook("Ebook only")

    expect(await post()).toStrictEqual({ enqueued: 2, skipped: 0 })

    const jobs = await waitForJobsToSettle()
    const transcodes = jobs.filter((job) => job.type === "book_transcode")
    expect(transcodes).toHaveLength(2)
    expect(transcodes.map((job) => job.bookUuid).toSorted()).toStrictEqual(
      [withAudiobookA, withAudiobookB].toSorted(),
    )
  })

  it("snapshots the current settings into the job config", async () => {
    ctx = setupTestDb({
      codec: "libmp3lame",
      bitrate: "128k",
      audioImportStrategy: "convert-alongside",
      audioTranscodeSuffix: "  spaced  ",
    })
    await insertAdmin()
    await insertBook("Book A", { audiobook: true })

    expect(await post()).toStrictEqual({ enqueued: 1, skipped: 0 })

    const [job] = (await waitForJobsToSettle()).filter(
      (candidate) => candidate.type === "book_transcode",
    )
    expect(job?.config).toStrictEqual({
      strategy: "convert-alongside",
      codec: "libmp3lame",
      bitrate: "128k",
      suffix: "spaced",
      parallelism: 1,
    })
  })

  it("skips books that already have an active transcode job", async () => {
    ctx = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "replace",
    })
    await insertAdmin()

    const queued = await insertBook("Book A", { audiobook: true })
    await insertBook("Book B", { audiobook: true })

    await createJob({
      type: "book_transcode",
      bookUuid: queued,
      restart: false,
      config: {
        strategy: "replace",
        codec: "libopus",
        bitrate: null,
        suffix: "_transcoded",
        parallelism: 1,
      },
      position: 0,
    })

    expect(await post()).toStrictEqual({ enqueued: 1, skipped: 1 })

    const jobs = await waitForJobsToSettle()
    const transcodes = jobs.filter((job) => job.type === "book_transcode")
    expect(transcodes).toHaveLength(2)
  })

  it("skips books whose audiobook is missing", async () => {
    ctx = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "replace",
    })
    await insertAdmin()

    await insertBook("Gone", { audiobook: true, missing: true })
    const present = await insertBook("Present", { audiobook: true })

    expect(await post()).toStrictEqual({ enqueued: 1, skipped: 0 })

    const jobs = await waitForJobsToSettle()
    const transcodes = jobs.filter((job) => job.type === "book_transcode")
    expect(transcodes).toHaveLength(1)
    expect(transcodes[0]?.bookUuid).toBe(present)
  })

  it("enqueues nothing when the strategy is skip", async () => {
    ctx = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "skip",
    })
    await insertAdmin()
    await insertBook("Book A", { audiobook: true })

    expect(await post()).toStrictEqual({ enqueued: 0, skipped: 0 })
    expect(await getJobs()).toStrictEqual([])
  })

  it("enqueues nothing when no codec is chosen", async () => {
    ctx = setupTestDb({
      codec: null,
      audioImportStrategy: "replace",
    })
    await insertAdmin()
    await insertBook("Book A", { audiobook: true })

    expect(await post()).toStrictEqual({ enqueued: 0, skipped: 0 })
    expect(await getJobs()).toStrictEqual([])
  })

  it("rejects callers without the bookProcess permission", async () => {
    ctx = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "replace",
    })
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

    const forbidden = await transcodeAll(call(readerToken), {
      params: Promise.resolve({}),
    })
    expect(forbidden?.status).toBe(403)

    const unauthenticated = await transcodeAll(call(null), {
      params: Promise.resolve({}),
    })
    expect(unauthenticated?.status).toBe(401)
  })
})
