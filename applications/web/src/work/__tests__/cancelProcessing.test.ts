import { afterEach, expect, it } from "vitest"

import { setupTestDb, type TestDbContext } from "@/__tests__/harness/testDb"
import { createBook } from "@/database/books"
import { getJob } from "@/database/jobs"
import { cancelProcessing } from "@/work/distributor"

let ctx!: TestDbContext

afterEach(() => {
  ctx[Symbol.dispose]()
})

it("cancels the alignment rather than a newer transcode", async () => {
  ctx = setupTestDb()
  const { uuid: bookUuid } = await createBook({ title: "Two jobs" })

  async function insertJob(
    type: "book_align" | "book_transcode",
    createdAt: string,
  ) {
    const { uuid } = await ctx.db
      .insertInto("job")
      .values({ type, bookUuid, status: "PAUSED", createdAt })
      .returning("uuid as uuid")
      .executeTakeFirstOrThrow()
    return uuid
  }
  const align = await insertJob("book_align", "2026-01-01 00:00:00")
  const transcode = await insertJob("book_transcode", "2026-01-02 00:00:00")

  await cancelProcessing(bookUuid)

  expect((await getJob(align))?.status).toBe("CANCELED")
  expect((await getJob(transcode))?.status).toBe("PAUSED")
})
