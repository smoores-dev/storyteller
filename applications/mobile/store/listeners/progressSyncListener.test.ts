import { expect, test, vi } from "vitest"

import { type UUID } from "@/uuid"

const mocks = vi.hoisted(() => ({
  backfillProgression: vi.fn(),
  fetchProgressV3: vi.fn(),
  flushProgressUpload: vi.fn(),
  resumeProgressSync: vi.fn(),
  scheduleProgressUpload: vi.fn(),
  syncProgressV3: vi.fn(),
}))

vi.mock("@/database/progressions", () => ({
  backfillProgression: mocks.backfillProgression,
}))

vi.mock("@/store/localApi", () => ({
  localApi: {
    endpoints: { updatePosition: { matchFulfilled: vi.fn() } },
    util: { invalidateTags: { match: vi.fn() } },
  },
}))

vi.mock("@/store/progressSync", () => ({
  fetchProgressV3: mocks.fetchProgressV3,
  flushProgressUpload: mocks.flushProgressUpload,
  resumeProgressSync: mocks.resumeProgressSync,
  scheduleProgressUpload: mocks.scheduleProgressUpload,
  syncProgressV3: mocks.syncProgressV3,
}))

vi.mock("@/store/slices/bookshelfSlice", () => ({
  bookshelfSlice: {
    actions: {
      bookOpened: vi.fn(),
      miniPlayerWidgetSwiped: vi.fn(),
      bookDeleted: vi.fn(),
    },
  },
}))

vi.mock("./listenerMiddleware", () => ({ startAppListening: vi.fn() }))

const { fetchAndSchedule } = await import("./progressSyncListener")

const bookUuid = "11111111-1111-4111-8111-111111111111" as UUID

test("fetches before backfilling and scheduling an upload", async () => {
  const calls: string[] = []
  mocks.fetchProgressV3.mockImplementation(async () => {
    calls.push("fetch")
  })
  mocks.backfillProgression.mockImplementation(async () => {
    calls.push("backfill")
  })
  mocks.scheduleProgressUpload.mockImplementation(() => {
    calls.push("schedule")
  })

  await fetchAndSchedule(null as never, bookUuid, "ebook")

  expect(calls).toEqual(["fetch", "backfill", "schedule"])
})
