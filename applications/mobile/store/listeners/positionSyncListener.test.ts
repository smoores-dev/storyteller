import { beforeEach, expect, test, vi } from "vitest"

import { type RootState } from "@/store/appState"
import { type UUID } from "@/uuid"

const mocks = vi.hoisted(() => ({
  positions: [] as unknown[],
  statuses: [] as unknown[],
  getDownloadedPositions: vi.fn(),
  getDirtyStatuses: vi.fn(),
  setBookStatusClean: vi.fn(),
  getBook: vi.fn(),
  hasProgressionRecord: vi.fn(),
  getProgressSyncVersion: vi.fn(),
  isV2UploadBlocked: vi.fn(),
  syncProgressV3: vi.fn(),
  updatePosition: vi.fn(),
  getPosition: vi.fn(),
  listStatuses: vi.fn(),
  updateStatus: vi.fn(),
  getPositionFormat: vi.fn(),
}))

vi.mock("react-native", () => ({
  AppState: { currentState: "active" },
}))

vi.mock("@/database/books", () => ({ getBook: mocks.getBook }))
vi.mock("@/database/progressions", () => ({
  hasProgressionRecord: mocks.hasProgressionRecord,
}))
vi.mock("@/database/positions", () => ({
  getDownloadedPositions: mocks.getDownloadedPositions,
}))
vi.mock("@/database/statuses", () => ({
  getDirtyStatuses: mocks.getDirtyStatuses,
  setBookStatusClean: mocks.setBookStatusClean,
}))
vi.mock("@/logger", () => ({ logger: { debug: vi.fn() } }))
vi.mock("@/modules/readium", () => ({
  areLocatorsEqual: vi.fn(() => true),
}))
vi.mock("@/store/actions", () => ({
  databaseReady: vi.fn(),
  serverPositionUpdated: vi.fn((payload) => ({ type: "server", payload })),
}))
vi.mock("@/store/localApi", () => ({
  localApi: {
    endpoints: {
      updateStatus: { matchFulfilled: vi.fn() },
    },
  },
}))
vi.mock("@/store/locatorFormat", () => ({
  getPositionFormat: mocks.getPositionFormat,
}))
vi.mock("@/store/progressSync", () => ({
  isV2UploadBlocked: mocks.isV2UploadBlocked,
  syncProgressV3: mocks.syncProgressV3,
}))
vi.mock("@/store/serverApi", () => ({
  getProgressSyncVersion: mocks.getProgressSyncVersion,
  serverApi: {
    endpoints: {
      updatePosition: {
        initiate: (args: unknown) => ({ kind: "updatePosition", args }),
      },
      getPosition: {
        initiate: (args: unknown) => ({ kind: "getPosition", args }),
      },
      listStatuses: {
        initiate: (args: unknown) => ({ kind: "listStatuses", args }),
      },
      updateStatus: {
        initiate: (args: unknown) => ({ kind: "updateStatus", args }),
      },
    },
  },
}))
vi.mock("./listenerMiddleware", () => ({ startAppListening: vi.fn() }))

const { syncPositions, syncStatuses } = await import("./positionSyncListener")

const bookUuid = "11111111-1111-4111-8111-111111111111" as UUID
const serverUuid = "22222222-2222-4222-8222-222222222222" as UUID
const locator = {
  href: "OPS/chapter.xhtml",
  type: "application/xhtml+xml",
  locations: { charOffset: 1, totalProgression: 0.5 },
}
const state = {
  bookshelf: {
    currentlyPlayingBookUuid: bookUuid,
    currentlyPlayingFormat: "ebook",
  },
} as RootState

function makeDispatch() {
  return vi.fn((action: { kind: string; args: never }) => ({
    unwrap: () => {
      if (action.kind === "updatePosition")
        return mocks.updatePosition(action.args)
      if (action.kind === "getPosition") return mocks.getPosition(action.args)
      if (action.kind === "listStatuses") return mocks.listStatuses(action.args)
      return mocks.updateStatus(action.args)
    },
  }))
}

beforeEach(() => {
  mocks.positions = [{ bookUuid, serverUuid, timestamp: 1, locator }]
  mocks.statuses = []
  mocks.getDownloadedPositions.mockResolvedValue(mocks.positions)
  mocks.getDirtyStatuses.mockResolvedValue(mocks.statuses)
  mocks.getBook.mockResolvedValue({ uuid: bookUuid, serverUuid })
  mocks.hasProgressionRecord.mockResolvedValue(false)
  mocks.getProgressSyncVersion.mockResolvedValue("v2")
  mocks.isV2UploadBlocked.mockResolvedValue(false)
  mocks.getPositionFormat.mockReturnValue("ebook")
  mocks.updatePosition.mockResolvedValue(null)
  mocks.getPosition.mockResolvedValue({ locator, timestamp: 1 })
  mocks.listStatuses.mockResolvedValue([])
  mocks.updateStatus.mockResolvedValue(null)
})

test("does not send a legacy position to a v3-capable server", async () => {
  mocks.getProgressSyncVersion.mockResolvedValue("v3")
  const dispatch = makeDispatch()

  await syncPositions(dispatch as never, state)

  expect(mocks.updatePosition).not.toHaveBeenCalled()
  expect(mocks.listStatuses).not.toHaveBeenCalled()
})

test("keeps legacy uploads and blocked-version guards on v2 servers", async () => {
  const dispatch = makeDispatch()
  await syncPositions(dispatch as never, state)
  expect(mocks.updatePosition).toHaveBeenCalledTimes(1)

  mocks.isV2UploadBlocked.mockResolvedValue(true)
  await syncPositions(dispatch as never, state)
  expect(mocks.updatePosition).toHaveBeenCalledTimes(1)
})

test("syncs dirty statuses independently of positions", async () => {
  mocks.statuses = [{ bookUuid, name: "reading" }]
  mocks.getDirtyStatuses.mockResolvedValue(mocks.statuses)
  mocks.getBook.mockResolvedValue({ uuid: bookUuid, serverUuid })
  mocks.listStatuses.mockResolvedValue([{ name: "reading", uuid: "status" }])
  const dispatch = makeDispatch()

  await syncStatuses(dispatch as never)

  expect(mocks.updateStatus).toHaveBeenCalledTimes(1)
  expect(mocks.setBookStatusClean).toHaveBeenCalledWith(bookUuid)
  expect(mocks.updatePosition).not.toHaveBeenCalled()
})
