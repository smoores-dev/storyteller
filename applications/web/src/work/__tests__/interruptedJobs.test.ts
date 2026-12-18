import type Piscina from "piscina"
import { expect, it, vi } from "vitest"

import { setupTestDb } from "@/__tests__/harness/testDb"
import { createBook } from "@/database/books"
import { createJob, getJob, updateJob } from "@/database/jobs"

it("resumes an interrupted align job ahead of a queued transcode", async () => {
  using _db = setupTestDb()
  const started = Promise.withResolvers<{ jobUuid: string }>()
  const finish = Promise.withResolvers<undefined>()
  globalThis.alignmentPiscina = {
    run: vi.fn((input: { jobUuid: string }) => {
      started.resolve(input)
      return finish.promise
    }),
  } as unknown as Piscina
  const { pump } = await import("@/work/distributor")

  const { uuid: bookUuid } = await createBook({
    title: "Interrupted",
    language: "en",
  })
  const align = await createJob({
    type: "book_align",
    bookUuid,
    restart: false,
    config: null,
    position: 0,
  })
  await updateJob(align.uuid, { status: "RUNNING" })
  const transcode = await createJob({
    type: "book_transcode",
    bookUuid,
    restart: false,
    config: {
      strategy: "skip",
      codec: "libopus",
      bitrate: null,
      suffix: "_transcoded",
      parallelism: 1,
    },
    position: 1,
  })

  await pump()

  expect((await started.promise).jobUuid).toBe(align.uuid)
  expect((await getJob(transcode.uuid))?.status).toBe("QUEUED")

  finish.resolve(undefined)
  await vi.waitFor(async () => {
    expect((await getJob(transcode.uuid))?.status).toBe("DONE")
  })
})
