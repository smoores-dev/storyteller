import { configureStore } from "@reduxjs/toolkit"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

import { type AppDispatch } from "@/store/appState"

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  getItemAsync: vi.fn(),
  servers: [
    {
      uuid: "11111111-1111-4111-8111-111111111111",
      baseUrl: "https://one.example",
    },
    {
      uuid: "22222222-2222-4222-8222-222222222222",
      baseUrl: "https://two.example",
    },
  ],
}))

vi.mock("expo-secure-store", () => ({
  getItemAsync: mocks.getItemAsync,
}))

vi.mock("@/database/serverBooks", () => ({
  upsertServerBooks: vi.fn(),
}))

vi.mock("./localApi", async () => {
  const { createApi } = await import("@reduxjs/toolkit/query/react")
  type TestServer = { uuid: string; baseUrl: string }

  return {
    localApi: createApi({
      reducerPath: "localApi",
      baseQuery: () => ({ data: null }),
      endpoints: (build) => ({
        listServers: build.query<TestServer[], void>({
          queryFn: () => ({
            data: mocks.servers.map((server) => ({ ...server })),
          }),
        }),
      }),
    }),
  }
})

const {
  getProgressSyncVersion,
  invalidateProgressSyncCapabilities,
  refreshProgressSyncCapabilities,
  serverApi,
} = await import("./serverApi")
const { localApi } = await import("./localApi")

const serverUuid = "11111111-1111-4111-8111-111111111111"
const otherServerUuid = "22222222-2222-4222-8222-222222222222"
const bookUuid = "33333333-3333-4333-8333-333333333333"

const publicServerInfo = {
  id: serverUuid,
  publicUrl: null,
  publicKey: "public-key",
  capabilities: ["progress-sync/v3"],
}

const progressionDocument = {
  modified: "2026-12-27T00:00:00.000Z",
  device: { id: "urn:uuid:44444444-4444-4444-8444-444444444444", name: "Test" },
  progression: 0.5,
  references: ["OPS/chapter.xhtml#char=12"],
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

function makeStore() {
  const store = configureStore({
    reducer: {
      [serverApi.reducerPath]: serverApi.reducer,
      [localApi.reducerPath]: localApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: false,
        immutableCheck: false,
      }).concat([serverApi.middleware, localApi.middleware]),
  })

  return {
    store,
    dispatch: store.dispatch as unknown as AppDispatch,
  }
}

beforeEach(() => {
  invalidateProgressSyncCapabilities()
  vi.stubGlobal("fetch", mocks.fetch)
  mocks.fetch.mockReset()
  mocks.getItemAsync.mockReset()
  mocks.getItemAsync.mockResolvedValue("access-token")
  mocks.servers[0]!.baseUrl = "https://one.example"
  mocks.servers[1]!.baseUrl = "https://two.example"
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test("uses authenticated v3 URLs for progress requests", async () => {
  const { dispatch } = makeStore()
  mocks.fetch.mockImplementation(async (request: Request) => {
    if (request.url.includes("/api/v3/")) {
      return jsonResponse(progressionDocument)
    }
    throw new Error(`Unexpected request: ${request.url}`)
  })

  await dispatch(
    serverApi.endpoints.getProgressV3.initiate(
      { bookUuid, serverUuid, format: "ebook" },
      { subscribe: false },
    ),
  ).unwrap()
  await dispatch(
    serverApi.endpoints.updateProgressV3.initiate({
      bookUuid,
      serverUuid,
      format: "ebook",
      document: progressionDocument,
    }),
  ).unwrap()

  expect(mocks.fetch).toHaveBeenCalledTimes(2)
  const getRequest = mocks.fetch.mock.calls[0]![0] as Request
  const postRequest = mocks.fetch.mock.calls[1]![0] as Request
  const expectedUrl = `https://one.example/api/v3/books/${bookUuid}/progress?format=ebook`
  expect(getRequest.url).toBe(expectedUrl)
  expect(postRequest.url).toBe(expectedUrl)
  expect(getRequest.headers.get("Authorization")).toBe("Bearer access-token")
  expect(postRequest.headers.get("Authorization")).toBe("Bearer access-token")
  expect(postRequest.method).toBe("POST")
  expect(await postRequest.json()).toEqual(progressionDocument)
})

test("loads public server info without auth and leaves v2 writes unchanged", async () => {
  const { dispatch } = makeStore()
  mocks.fetch.mockImplementation(async (request: Request) => {
    if (request.url.endsWith("/api/v2/server/public")) {
      return jsonResponse(publicServerInfo)
    }
    if (request.url.endsWith(`/api/v2/books/${bookUuid}/positions`)) {
      return jsonResponse(null)
    }
    throw new Error(`Unexpected request: ${request.url}`)
  })

  await dispatch(
    serverApi.endpoints.getServerInfo.initiate(
      { serverUuid },
      { subscribe: false },
    ),
  ).unwrap()
  await dispatch(
    serverApi.endpoints.updatePosition.initiate({
      bookUuid,
      serverUuid,
      locator: {
        href: "OPS/chapter.xhtml",
        type: "application/xhtml+xml",
        locations: { progression: 0 },
      },
      timestamp: 1,
    }),
  ).unwrap()

  const infoRequest = mocks.fetch.mock.calls[0]![0] as Request
  const positionRequest = mocks.fetch.mock.calls[1]![0] as Request
  expect(infoRequest.url).toBe("https://one.example/api/v2/server/public")
  expect(infoRequest.headers.get("Authorization")).toBeNull()
  expect(positionRequest.url).toBe(
    `https://one.example/api/v2/books/${bookUuid}/positions`,
  )
  expect(positionRequest.headers.get("Authorization")).toBe(
    "Bearer access-token",
  )
})

test("caches capability per server and uses v2 when it is missing", async () => {
  const { dispatch } = makeStore()
  const requests: Request[] = []
  mocks.fetch.mockImplementation(async (request: Request) => {
    requests.push(request)
    if (request.url.startsWith("https://one.example/")) {
      return jsonResponse(publicServerInfo)
    }
    if (request.url.startsWith("https://two.example/")) {
      return jsonResponse({ ...publicServerInfo, capabilities: [] })
    }
    throw new Error(`Unexpected request: ${request.url}`)
  })

  await expect(getProgressSyncVersion(dispatch, serverUuid)).resolves.toBe("v3")
  await expect(getProgressSyncVersion(dispatch, serverUuid)).resolves.toBe("v3")
  await expect(getProgressSyncVersion(dispatch, otherServerUuid)).resolves.toBe(
    "v2",
  )
  await expect(getProgressSyncVersion(dispatch, otherServerUuid)).resolves.toBe(
    "v2",
  )

  expect(requests).toHaveLength(2)
  expect(requests.map((request) => request.url)).toEqual([
    "https://one.example/api/v2/server/public",
    "https://two.example/api/v2/server/public",
  ])
})

test("does not cache a failed capability probe", async () => {
  const { dispatch } = makeStore()
  let fail = true
  mocks.fetch.mockImplementation(async () => {
    if (fail) {
      fail = false
      throw new Error("offline")
    }
    return jsonResponse(publicServerInfo)
  })

  await expect(getProgressSyncVersion(dispatch, serverUuid)).resolves.toBe("v2")
  await expect(getProgressSyncVersion(dispatch, serverUuid)).resolves.toBe("v3")
  expect(mocks.fetch).toHaveBeenCalledTimes(2)
})

test("rechecks a server after the cache expires", async () => {
  const { dispatch } = makeStore()
  const now = vi.spyOn(Date, "now").mockReturnValue(1_000)
  mocks.fetch.mockImplementation(async () => jsonResponse(publicServerInfo))

  await expect(getProgressSyncVersion(dispatch, serverUuid)).resolves.toBe("v3")
  now.mockReturnValue(61_001)
  await expect(getProgressSyncVersion(dispatch, serverUuid)).resolves.toBe("v3")

  expect(mocks.fetch).toHaveBeenCalledTimes(2)
})

test("rechecks when a server URL changes and refreshes all servers", async () => {
  const { dispatch } = makeStore()
  const requests: Request[] = []
  mocks.fetch.mockImplementation(async (request: Request) => {
    requests.push(request)
    if (request.url.startsWith("https://changed.example/")) {
      return jsonResponse({ ...publicServerInfo, capabilities: [] })
    }
    return jsonResponse(publicServerInfo)
  })

  await expect(getProgressSyncVersion(dispatch, serverUuid)).resolves.toBe("v3")
  mocks.servers[0]!.baseUrl = "https://changed.example"
  await expect(getProgressSyncVersion(dispatch, serverUuid)).resolves.toBe("v2")
  expect(requests.at(-1)?.url).toBe(
    "https://changed.example/api/v2/server/public",
  )

  await refreshProgressSyncCapabilities(dispatch)
  expect(
    requests.filter((request) => request.url.endsWith("/server/public")),
  ).toHaveLength(4)
})
