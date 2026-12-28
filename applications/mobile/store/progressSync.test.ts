import { afterEach, beforeEach, expect, test, vi } from "vitest"

import { type ProgressionRecord } from "@/database/progressions"
import { type AppDispatch, type RootState } from "@/store/appState"
import { type UUID } from "@/uuid"

const mocks = vi.hoisted(() => ({
  records: new Map<string, ProgressionRecord>(),
  book: {
    serverUuid: "22222222-2222-4222-8222-222222222222",
    ebook: { downloadStatus: "DOWNLOADED" },
    audiobook: { downloadStatus: "DOWNLOADED" },
    readaloud: { downloadStatus: "DOWNLOADED" },
  },
  document: {
    modified: "2026-12-27T00:00:00.000Z",
    device: {
      id: "urn:uuid:44444444-4444-4444-8444-444444444444",
      name: "Test",
    },
    progression: 0.5,
    references: ["OPS/chapter.xhtml#char=12"],
  },
  getBook: vi.fn(),
  getOverlayClipsForBook: vi.fn(),
  getPositionsForBook: vi.fn(),
  getProgressSyncVersion: vi.fn(),
  getProgressDevice: vi.fn(),
  buildProgressDocument: vi.fn(),
  applyProgressDocument: vi.fn(),
  backfillProgression: vi.fn(),
  confirmProgression: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
  getClip: vi.fn(),
  getCurrentClip: vi.fn(),
}))

vi.mock("@/database/books", () => ({
  getBook: mocks.getBook,
  getOverlayClipsForBook: mocks.getOverlayClipsForBook,
  getPositionsForBook: mocks.getPositionsForBook,
}))

vi.mock("@/database/progressions", () => ({
  backfillProgression: mocks.backfillProgression,
  confirmProgression: mocks.confirmProgression,
  getProgression: vi.fn(async (bookUuid: string, format: string) =>
    mocks.records.get(`${bookUuid}:${format}`),
  ),
  getProgressions: vi.fn(async () => [...mocks.records.values()]),
}))

vi.mock("@/logger", () => ({ logger: { debug: vi.fn() } }))

vi.mock("@/modules/readium", () => ({
  Storyteller: {
    getClip: mocks.getClip,
    getCurrentClip: mocks.getCurrentClip,
  },
}))

vi.mock("./progressDevice", () => ({
  getProgressDevice: mocks.getProgressDevice,
}))

vi.mock("./progressDocument", () => ({
  buildProgressDocument: mocks.buildProgressDocument,
}))

vi.mock("./progressApplySync", () => ({
  applyProgressDocument: mocks.applyProgressDocument,
}))

vi.mock("./serverApi", () => ({
  getProgressSyncVersion: mocks.getProgressSyncVersion,
  serverApi: {
    endpoints: {
      getProgressV3: {
        initiate: (args: unknown) => ({ kind: "get", args }),
      },
      updateProgressV3: {
        initiate: (args: unknown) => ({ kind: "post", args }),
      },
    },
  },
}))

const {
  fetchProgressV3,
  flushProgressUpload,
  isV2UploadBlocked,
  resetProgressSyncState,
  resumeProgressSync,
  scheduleProgressUpload,
  syncProgressV3,
  uploadProgressV3,
} = await import("./progressSync")

const bookUuid = "11111111-1111-4111-8111-111111111111" as UUID
const otherBookUuid = "33333333-3333-4333-8333-333333333333" as UUID
const serverUuid = "22222222-2222-4222-8222-222222222222" as UUID

function makeRecord(
  overrides: Partial<ProgressionRecord> = {},
): ProgressionRecord {
  return {
    bookUuid,
    format: "ebook",
    locator: {
      href: "OPS/chapter.xhtml",
      type: "application/xhtml+xml",
      locations: { charOffset: 12, totalProgression: 0.5 },
    },
    modified: "2026-12-27T00:00:00.000Z",
    state: "unconfirmed",
    version: 1,
    createdAt: "2026-12-27T00:00:00.000Z",
    updatedAt: "2026-12-27T00:00:00.000Z",
    ...overrides,
  }
}

function setRecord(record: ProgressionRecord) {
  mocks.records.set(`${record.bookUuid}:${record.format}`, record)
}

function makeState(
  currentBookUuid: UUID | null = bookUuid,
  currentFormat: "ebook" | "audiobook" | "readaloud" | null = "ebook",
) {
  return {
    bookshelf: {
      currentlyPlayingBookUuid: currentBookUuid,
      currentlyPlayingFormat: currentFormat,
      playbackSpeedContext: "listening",
      isPlaying: false,
      readerOpen: false,
      readerLocator: null,
      currentTrack: null,
      position: 0,
    },
  } as RootState
}

function makeContext(state = makeState()) {
  const dispatch = vi.fn((action: { kind: string; args: never }) => ({
    unwrap: () =>
      action.kind === "get" ? mocks.get(action.args) : mocks.post(action.args),
  }))
  return {
    context: {
      dispatch: dispatch as unknown as AppDispatch,
      getState: () => state,
    },
    dispatch,
  }
}

beforeEach(() => {
  resetProgressSyncState()
  mocks.records.clear()
  mocks.getBook.mockImplementation(async (uuid: UUID) => ({
    ...mocks.book,
    uuid,
  }))
  mocks.getOverlayClipsForBook.mockResolvedValue(null)
  mocks.getPositionsForBook.mockResolvedValue(null)
  mocks.getProgressSyncVersion.mockResolvedValue("v3")
  mocks.getProgressDevice.mockResolvedValue(mocks.document.device)
  mocks.buildProgressDocument.mockReturnValue(mocks.document)
  mocks.applyProgressDocument.mockResolvedValue("not-newer")
  mocks.backfillProgression.mockResolvedValue(undefined)
  mocks.getClip.mockResolvedValue(null)
  mocks.getCurrentClip.mockResolvedValue(null)
  mocks.get.mockResolvedValue(mocks.document)
  mocks.post.mockResolvedValue(mocks.document)
  mocks.confirmProgression.mockImplementation(
    async (uuid: UUID, format: "ebook", version: number) => {
      const key = `${uuid}:${format}`
      const record = mocks.records.get(key)
      if (!record || record.version !== version) return undefined
      const confirmed = { ...record, state: "confirmed" as const }
      mocks.records.set(key, confirmed)
      return confirmed
    },
  )
})

afterEach(() => {
  resetProgressSyncState()
  vi.useRealTimers()
  vi.clearAllMocks()
})

test("confirms a successful upload and ignores a stale response", async () => {
  setRecord(makeRecord())
  const { context } = makeContext()

  await uploadProgressV3(context, bookUuid, "ebook")

  expect(mocks.post).toHaveBeenCalledTimes(1)
  expect(mocks.records.get(`${bookUuid}:ebook`)?.state).toBe("confirmed")

  setRecord(makeRecord({ version: 2 }))
  mocks.post.mockImplementation(async () => {
    setRecord(makeRecord({ version: 3 }))
    return mocks.document
  })
  await uploadProgressV3(context, bookUuid, "ebook")

  expect(mocks.records.get(`${bookUuid}:ebook`)).toMatchObject({
    version: 3,
    state: "unconfirmed",
  })
})

test("passes explicit reader visibility to the document adapter", async () => {
  setRecord(makeRecord())
  const state = makeState()
  const readerLocator = {
    ...makeRecord().locator,
    locations: { charOffset: 99, totalProgression: 0.75 },
  }
  state.bookshelf.readerOpen = true
  state.bookshelf.readerLocator = readerLocator
  const { context } = makeContext(state)

  await uploadProgressV3(context, bookUuid, "ebook")

  expect(mocks.buildProgressDocument.mock.calls[0]?.[3]).toMatchObject({
    readerOpen: true,
    readerLocator,
  })
})

test("fetches after a conflict and offers the document for restoration", async () => {
  setRecord(makeRecord())
  const { context } = makeContext()
  mocks.post.mockRejectedValue({ status: 409 })
  mocks.get.mockResolvedValue({
    ...mocks.document,
    modified: "2026-12-28T00:00:00.000Z",
  })

  await uploadProgressV3(context, bookUuid, "ebook")

  expect(mocks.get).toHaveBeenCalledTimes(2)
  expect(mocks.records.get(`${bookUuid}:ebook`)).toMatchObject({
    state: "unconfirmed",
    version: 1,
  })
  expect(mocks.applyProgressDocument).toHaveBeenCalledWith(
    context.dispatch,
    expect.objectContaining({ uuid: bookUuid }),
    "ebook",
    expect.objectContaining({ modified: "2026-12-28T00:00:00.000Z" }),
    1,
  )
})

test("refetches instead of uploading when applying loses a version race", async () => {
  vi.useFakeTimers()
  setRecord(makeRecord())
  const { context } = makeContext()
  mocks.applyProgressDocument.mockResolvedValueOnce("stale")

  await uploadProgressV3(context, bookUuid, "ebook")
  expect(mocks.get).toHaveBeenCalledTimes(1)
  expect(mocks.post).not.toHaveBeenCalled()

  await vi.advanceTimersByTimeAsync(1_000)
  expect(mocks.get).toHaveBeenCalledTimes(2)
  expect(mocks.post).toHaveBeenCalledTimes(1)
})

test("retries transient failures with increasing delays", async () => {
  vi.useFakeTimers()
  setRecord(makeRecord())
  const { context } = makeContext()
  mocks.post
    .mockRejectedValueOnce({ status: 500 })
    .mockResolvedValueOnce(mocks.document)

  flushProgressUpload(context, bookUuid, "ebook")
  await vi.advanceTimersByTimeAsync(0)
  expect(mocks.post).toHaveBeenCalledTimes(1)

  await vi.advanceTimersByTimeAsync(999)
  expect(mocks.post).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(mocks.post).toHaveBeenCalledTimes(2)
  expect(mocks.records.get(`${bookUuid}:ebook`)?.state).toBe("confirmed")
})

test("defers the first upload when its fetch fails", async () => {
  vi.useFakeTimers()
  setRecord(makeRecord())
  const { context } = makeContext()
  mocks.get.mockRejectedValue({ status: 500 })

  await uploadProgressV3(context, bookUuid, "ebook")
  expect(mocks.post).not.toHaveBeenCalled()

  mocks.get.mockResolvedValue(mocks.document)
  await vi.advanceTimersByTimeAsync(1_000)
  expect(mocks.post).toHaveBeenCalledTimes(1)
  expect(mocks.records.get(`${bookUuid}:ebook`)?.state).toBe("confirmed")
})

test("waits for sign-in after a 401 and resumes pending uploads", async () => {
  vi.useFakeTimers()
  setRecord(makeRecord())
  const { context } = makeContext()
  mocks.post.mockRejectedValueOnce({ status: 401 })

  flushProgressUpload(context, bookUuid, "ebook")
  await vi.advanceTimersByTimeAsync(0)
  await vi.advanceTimersByTimeAsync(10_000)
  expect(mocks.post).toHaveBeenCalledTimes(1)
  await fetchProgressV3(context, bookUuid, "ebook")
  expect(mocks.get).toHaveBeenCalledTimes(1)

  mocks.post.mockResolvedValue(mocks.document)
  await resumeProgressSync(context)
  expect(mocks.post).toHaveBeenCalledTimes(2)
  expect(mocks.records.get(`${bookUuid}:ebook`)?.state).toBe("confirmed")
})

test("debounces changes and enforces the maximum wait", async () => {
  vi.useFakeTimers()
  setRecord(makeRecord())
  const { context } = makeContext()

  scheduleProgressUpload(context, bookUuid, "ebook")
  await vi.advanceTimersByTimeAsync(4_000)
  scheduleProgressUpload(context, bookUuid, "ebook")
  await vi.advanceTimersByTimeAsync(4_999)
  expect(mocks.post).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(mocks.post).toHaveBeenCalledTimes(1)

  resetProgressSyncState()
  setRecord(makeRecord({ version: 2 }))
  mocks.post.mockClear()
  scheduleProgressUpload(context, bookUuid, "ebook")
  for (let index = 0; index < 59; index++) {
    await vi.advanceTimersByTimeAsync(1_000)
    scheduleProgressUpload(context, bookUuid, "ebook")
  }
  await vi.advanceTimersByTimeAsync(1_000)
  expect(mocks.post).toHaveBeenCalledTimes(1)
})

test("stops a terminal version and blocks its legacy fallback", async () => {
  setRecord(makeRecord())
  const { context } = makeContext()
  mocks.post.mockRejectedValue({ status: 404 })

  await uploadProgressV3(context, bookUuid, "ebook")

  expect(mocks.getProgressSyncVersion).toHaveBeenCalledWith(
    context.dispatch,
    serverUuid,
    { force: true },
  )
  expect(await isV2UploadBlocked(bookUuid, "ebook")).toBe(true)
  expect(mocks.records.get(`${bookUuid}:ebook`)?.state).toBe("unconfirmed")

  setRecord(makeRecord({ version: 2 }))
  mocks.post.mockResolvedValue(mocks.document)
  await uploadProgressV3(context, bookUuid, "ebook")
  expect(mocks.records.get(`${bookUuid}:ebook`)).toMatchObject({
    version: 2,
    state: "confirmed",
  })
})

test("does not cancel a newer edit after a stale terminal response", async () => {
  vi.useFakeTimers()
  setRecord(makeRecord())
  const { context } = makeContext()
  mocks.post
    .mockImplementationOnce(async () => {
      setRecord(makeRecord({ version: 2 }))
      scheduleProgressUpload(context, bookUuid, "ebook")
      throw { status: 400 }
    })
    .mockResolvedValueOnce(mocks.document)

  flushProgressUpload(context, bookUuid, "ebook")
  await vi.advanceTimersByTimeAsync(0)
  expect(mocks.post).toHaveBeenCalledTimes(1)

  await vi.advanceTimersByTimeAsync(5_000)
  expect(mocks.post).toHaveBeenCalledTimes(2)
  expect(mocks.records.get(`${bookUuid}:ebook`)).toMatchObject({
    version: 2,
    state: "confirmed",
  })
})

test("blocks confirmed and in-flight versions from legacy fallback", async () => {
  setRecord(makeRecord({ state: "confirmed" }))
  expect(await isV2UploadBlocked(bookUuid, "ebook")).toBe(true)

  setRecord(makeRecord({ version: 2 }))
  expect(await isV2UploadBlocked(bookUuid, "ebook")).toBe(false)

  const { context } = makeContext()
  mocks.post.mockRejectedValue({ status: 500 })
  await uploadProgressV3(context, bookUuid, "ebook")
  expect(await isV2UploadBlocked(bookUuid, "ebook")).toBe(true)
})

test("uploads unconfirmed records at startup but polls only the current confirmed format", async () => {
  vi.useFakeTimers()
  setRecord(makeRecord({ state: "confirmed" }))
  setRecord(
    makeRecord({
      bookUuid: otherBookUuid,
      state: "confirmed",
      version: 4,
    }),
  )
  const { context } = makeContext()

  await syncProgressV3(context)
  expect(mocks.get).toHaveBeenCalledTimes(1)
  expect(mocks.get.mock.calls[0]?.[0]).toMatchObject({ bookUuid })

  await vi.advanceTimersByTimeAsync(9_000)
  await syncProgressV3(context)
  expect(mocks.get).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1_000)
  await syncProgressV3(context)
  expect(mocks.get).toHaveBeenCalledTimes(2)

  setRecord(makeRecord({ bookUuid: otherBookUuid, state: "unconfirmed" }))
  await syncProgressV3(context, { startup: true })
  expect(mocks.post).toHaveBeenCalledTimes(1)
  expect(mocks.post.mock.calls[0]?.[0]).toMatchObject({
    bookUuid: otherBookUuid,
  })
})

test("fetches a document and applies it using the pre-fetch version", async () => {
  setRecord(makeRecord({ version: 4 }))
  const { context } = makeContext()
  const document = { ...mocks.document, modified: "2026-12-28T00:00:00.000Z" }
  mocks.get.mockImplementation(async () => {
    setRecord(makeRecord({ version: 5 }))
    return document
  })

  await expect(fetchProgressV3(context, bookUuid, "ebook")).resolves.toEqual(
    document,
  )
  expect(mocks.applyProgressDocument).toHaveBeenCalledWith(
    context.dispatch,
    expect.objectContaining({ uuid: bookUuid }),
    "ebook",
    document,
    4,
  )
})

test("treats a GET 404 as no progress without applying", async () => {
  setRecord(makeRecord())
  const { context } = makeContext()
  mocks.get.mockRejectedValue({ status: 404 })

  await expect(fetchProgressV3(context, bookUuid, "ebook")).resolves.toBeNull()
  expect(mocks.applyProgressDocument).not.toHaveBeenCalled()
})
