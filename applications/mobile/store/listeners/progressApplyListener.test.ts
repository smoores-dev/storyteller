import { beforeEach, expect, test, vi } from "vitest"

import { serverProgressApplied } from "@/store/actions"
import { type AppDispatch, type RootState } from "@/store/appState"
import { type UUID } from "@/uuid"

const mocks = vi.hoisted(() => ({
  getClip: vi.fn(),
  seekTo: vi.fn(),
  getBook: vi.fn(),
  getBookPosition: vi.fn(),
  getProgression: vi.fn(),
  readerLocatorChanged: vi.fn((payload) => ({
    type: "readerLocatorChanged",
    payload,
  })),
}))

vi.mock("@/database/progressions", () => ({
  getProgression: mocks.getProgression,
}))

vi.mock("@/database/positions", () => ({
  getBookPosition: mocks.getBookPosition,
}))

vi.mock("@/modules/readium", () => ({
  Storyteller: {
    getClip: mocks.getClip,
    seekTo: mocks.seekTo,
  },
}))

vi.mock("@/store/localApi", () => ({
  localApi: {
    endpoints: {
      getBook: {
        initiate: (args: unknown) => ({ kind: "getBook", args }),
      },
    },
  },
}))

vi.mock("@/store/slices/bookshelfSlice", () => ({
  bookshelfSlice: {
    actions: { readerLocatorChanged: mocks.readerLocatorChanged },
  },
}))

vi.mock("./listenerMiddleware", () => ({ startAppListening: vi.fn() }))

const { handleServerProgressApplied } = await import("./progressApplyListener")

const bookUuid = "11111111-1111-4111-8111-111111111111" as UUID
const locator = {
  href: "OPS/chapter.xhtml",
  type: "application/xhtml+xml",
  locations: { charOffset: 4 },
}

function makeApi(
  currentBookUuid: UUID | null = bookUuid,
  currentFormat: "ebook" | "audiobook" | "readaloud" | null = "ebook",
) {
  const state = {
    bookshelf: {
      currentlyPlayingBookUuid: currentBookUuid,
      currentlyPlayingFormat: currentFormat,
    },
  } as RootState
  const dispatch = vi.fn(
    (action: { kind?: string; args?: unknown; type?: string }) => {
      if (action.kind === "getBook") {
        return { unwrap: () => mocks.getBook(action.args) }
      }
      return action
    },
  )
  return {
    api: {
      dispatch: dispatch as unknown as AppDispatch,
      getState: () => state,
    },
    dispatch,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getBook.mockResolvedValue({ uuid: bookUuid })
  mocks.getBookPosition.mockResolvedValue({ timestamp: 1_000, locator })
  mocks.getProgression.mockResolvedValue({
    modified: new Date(1_000).toISOString(),
    locator,
  })
  mocks.getClip.mockResolvedValue(null)
  mocks.seekTo.mockResolvedValue(undefined)
})

test("refreshes the reader without using the ordinary position mutation", async () => {
  const { api, dispatch } = makeApi()
  await handleServerProgressApplied(
    serverProgressApplied({
      bookUuid,
      format: "ebook",
      locator,
      readerLocator: locator,
      timestamp: 1_000,
    }),
    api,
  )

  expect(mocks.readerLocatorChanged).toHaveBeenCalledTimes(1)
  expect(mocks.getBook).toHaveBeenCalledTimes(1)
  expect(mocks.seekTo).not.toHaveBeenCalled()
  expect(
    dispatch.mock.calls.some(([action]) => action.type === "updatePosition"),
  ).toBe(false)
})

test("seeks an audiobook to the applied time with emission suppressed", async () => {
  const { api } = makeApi(bookUuid, "audiobook")
  await handleServerProgressApplied(
    serverProgressApplied({
      bookUuid,
      format: "audiobook",
      locator,
      timestamp: 1_000,
      playback: {
        audio: { relativeUrl: "Audio/one.mp3", position: 12.5 },
      },
    }),
    api,
  )

  expect(mocks.seekTo).toHaveBeenCalledWith("Audio/one.mp3", 12.5, true)
  expect(mocks.getClip).not.toHaveBeenCalled()
})

test("uses a Readaloud anchor to resolve the clip when no audio ref exists", async () => {
  const { api } = makeApi(bookUuid, "readaloud")
  mocks.getClip.mockResolvedValue({
    relativeUrl: "Audio/one.mp3",
    start: 10,
  })
  await handleServerProgressApplied(
    serverProgressApplied({
      bookUuid,
      format: "readaloud",
      locator,
      timestamp: 1_000,
      playback: { clipLocator: locator },
    }),
    api,
  )

  expect(mocks.getClip).toHaveBeenCalledWith(bookUuid, locator)
  expect(mocks.seekTo).toHaveBeenCalledWith("Audio/one.mp3", 10, true)
})

test("does not seek a different book or format", async () => {
  const { api } = makeApi(bookUuid, "ebook")
  await handleServerProgressApplied(
    serverProgressApplied({
      bookUuid,
      format: "audiobook",
      locator,
      timestamp: 1_000,
      playback: {
        audio: { relativeUrl: "Audio/one.mp3", position: 12.5 },
      },
    }),
    api,
  )

  expect(mocks.seekTo).not.toHaveBeenCalled()
})

test("resolves a Readaloud clip but prefers the explicit audio time", async () => {
  const { api } = makeApi(bookUuid, "readaloud")
  mocks.getClip.mockResolvedValue({
    relativeUrl: "Audio/one.mp3",
    start: 10,
  })
  await handleServerProgressApplied(
    serverProgressApplied({
      bookUuid,
      format: "readaloud",
      locator,
      timestamp: 1_000,
      playback: {
        audio: { relativeUrl: "Audio/one.mp3", position: 12.5 },
        clipLocator: locator,
      },
    }),
    api,
  )

  expect(mocks.getClip).toHaveBeenCalledWith(bookUuid, locator)
  expect(mocks.seekTo).toHaveBeenCalledWith("Audio/one.mp3", 12.5, true)
})

test("still seeks when the reader cache refresh fails", async () => {
  const { api } = makeApi(bookUuid, "audiobook")
  mocks.getBook.mockRejectedValue(new Error("cache unavailable"))
  await handleServerProgressApplied(
    serverProgressApplied({
      bookUuid,
      format: "audiobook",
      locator,
      timestamp: 1_000,
      playback: {
        audio: { relativeUrl: "Audio/one.mp3", position: 12.5 },
      },
    }),
    api,
  )

  expect(mocks.seekTo).toHaveBeenCalledWith("Audio/one.mp3", 12.5, true)
})

test("ignores a stale server update when a newer local position arrives", async () => {
  const { api } = makeApi(bookUuid, "audiobook")
  mocks.getBookPosition.mockResolvedValue({
    timestamp: 2_000,
    locator: { ...locator, locations: { charOffset: 99 } },
  })
  await handleServerProgressApplied(
    serverProgressApplied({
      bookUuid,
      format: "audiobook",
      locator,
      timestamp: 1_000,
      playback: {
        audio: { relativeUrl: "Audio/one.mp3", position: 12.5 },
      },
    }),
    api,
  )

  expect(mocks.getBook).not.toHaveBeenCalled()
  expect(mocks.readerLocatorChanged).not.toHaveBeenCalled()
  expect(mocks.seekTo).not.toHaveBeenCalled()
})

test("seeks audio-only Readaloud without replacing the reader position", async () => {
  const { api, dispatch } = makeApi(bookUuid, "readaloud")
  const audioLocator = {
    href: "Audio/one.mp3",
    type: "audio/mpeg",
    locations: { fragments: ["t=12.5"] },
  }
  mocks.getProgression.mockResolvedValue({
    modified: new Date(1_000).toISOString(),
    locator: audioLocator,
  })
  await handleServerProgressApplied(
    serverProgressApplied({
      bookUuid,
      format: "readaloud",
      locator: audioLocator,
      timestamp: 1_000,
      updatePosition: false,
      playback: {
        audio: { relativeUrl: "Audio/one.mp3", position: 12.5 },
      },
    }),
    api,
  )

  expect(mocks.getBook).not.toHaveBeenCalled()
  expect(mocks.readerLocatorChanged).not.toHaveBeenCalled()
  expect(mocks.seekTo).toHaveBeenCalledWith("Audio/one.mp3", 12.5, true)
  expect(
    dispatch.mock.calls.some(([action]) => action.type === "updatePosition"),
  ).toBe(false)
})

test("rechecks the position after asynchronous clip resolution", async () => {
  const { api } = makeApi(bookUuid, "readaloud")
  mocks.getClip.mockImplementation(async () => {
    mocks.getBookPosition.mockResolvedValue({
      timestamp: 2_000,
      locator: { ...locator, locations: { charOffset: 99 } },
    })
    return { relativeUrl: "Audio/one.mp3", start: 10 }
  })
  await handleServerProgressApplied(
    serverProgressApplied({
      bookUuid,
      format: "readaloud",
      locator,
      timestamp: 1_000,
      playback: { clipLocator: locator },
    }),
    api,
  )

  expect(mocks.seekTo).not.toHaveBeenCalled()
})
