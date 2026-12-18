import assert from "node:assert"

import { describe, it } from "vitest"

import { setupTestDb } from "@/__tests__/harness/testDb"
import { createJob, getBlockingJobForBook, updateJob } from "@/database/jobs"
import { type JobType } from "@/jobStatuses"
import { type UUID } from "@/uuid"
import type { TranscodeJobConfig } from "@/work/transcodeConfig"

const TRANSCODE_CONFIG: TranscodeJobConfig = {
  strategy: "replace",
  codec: "libopus",
  bitrate: null,
  suffix: "_transcoded",
  parallelism: 1,
}

type TestDbContext = ReturnType<typeof setupTestDb>

async function insertBook(ctx: TestDbContext, title: string): Promise<UUID> {
  const { uuid } = await ctx.db
    .insertInto("book")
    .values({ title, assetDir: title })
    .returning("uuid")
    .executeTakeFirstOrThrow()
  return uuid
}

function jobView(job: { uuid: UUID; bookUuid: UUID | null; type: JobType }): {
  uuid: UUID
  bookUuid: UUID | null
  type: JobType
} {
  return { uuid: job.uuid, bookUuid: job.bookUuid, type: job.type }
}

describe("transcode/align queue guards", () => {
  it("blocks an align job while the book has an unfinished transcode job", async () => {
    using _db = setupTestDb()
    const bookUuid = await insertBook(_db, "Guarded Book")

    const transcode = await createJob({
      type: "book_transcode",
      bookUuid,
      restart: false,
      config: TRANSCODE_CONFIG,
      position: 0,
    })
    const align = await createJob({
      type: "book_align",
      bookUuid,
      restart: false,
      config: null,
      position: 1,
    })

    assert.ok(
      await getBlockingJobForBook(jobView(align)),
      "an align job must wait for an unfinished transcode of the same book",
    )
    assert.strictEqual(
      await getBlockingJobForBook(jobView(transcode)),
      null,
      "a merely queued align must not block the transcode, or the pair deadlocks",
    )
  })

  it("blocks a transcode job only while an align job is running for the same book", async () => {
    using _db = setupTestDb()
    const bookUuid = await insertBook(_db, "Running Align Book")

    const align = await createJob({
      type: "book_align",
      bookUuid,
      restart: false,
      config: null,
      position: 0,
    })
    const transcode = await createJob({
      type: "book_transcode",
      bookUuid,
      restart: false,
      config: TRANSCODE_CONFIG,
      position: 1,
    })

    await updateJob(align.uuid, { status: "RUNNING" })
    assert.ok(
      await getBlockingJobForBook(jobView(transcode)),
      "a transcode job must wait for a running align of the same book",
    )

    await updateJob(align.uuid, { status: "PAUSED" })
    assert.strictEqual(
      await getBlockingJobForBook(jobView(transcode)),
      null,
      "a paused align must not block the transcode",
    )
  })

  it("never blocks jobs for different books", async () => {
    using _db = setupTestDb()
    const bookA = await insertBook(_db, "Book A")
    const bookB = await insertBook(_db, "Book B")

    const align = await createJob({
      type: "book_align",
      bookUuid: bookA,
      restart: false,
      config: null,
      position: 0,
    })
    await updateJob(align.uuid, { status: "RUNNING" })

    const transcode = await createJob({
      type: "book_transcode",
      bookUuid: bookB,
      restart: false,
      config: TRANSCODE_CONFIG,
      position: 1,
    })

    assert.strictEqual(await getBlockingJobForBook(jobView(transcode)), null)
    assert.strictEqual(await getBlockingJobForBook(jobView(align)), null)
  })
})
