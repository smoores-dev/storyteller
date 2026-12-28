import {
  type FetchArgs as BaseFetchArgs,
  createApi,
  fetchBaseQuery,
} from "@reduxjs/toolkit/query/react"
import * as SecureStore from "expo-secure-store"

import { type BookWithRelations } from "@storyteller/web/src/database/books"
import { type Position } from "@storyteller/web/src/database/positions"
import { type PublicServerInfo } from "@storyteller/web/src/database/servers"
import { type Status } from "@storyteller/web/src/database/statuses"
import { type ProgressionDocument } from "@storyteller/web/src/schemas/v3/progress"

import { upsertServerBooks } from "@/database/serverBooks"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { type AppDispatch } from "@/store/appState"
import { type UUID } from "@/uuid"

import { localApi } from "./localApi"

export type ServerApiVersion = "v2" | "v3"
export type ProgressFormat = "ebook" | "audiobook" | "readaloud"

interface FetchArgs extends BaseFetchArgs {
  serverUuid: UUID
  apiVersion?: ServerApiVersion
}

export const serverApi = createApi({
  reducerPath: "serverApi",
  async baseQuery(
    args: FetchArgs,
    baseQueryApi,
    extraOptions?: { auth?: boolean },
  ) {
    const { serverUuid, apiVersion = "v2", ...requestArgs } = args

    const { data: servers = [] } = await baseQueryApi.dispatch(
      localApi.endpoints.listServers.initiate(undefined, { subscribe: false }),
    )

    const server = servers.find((server) => server.uuid === serverUuid)

    if (!server) {
      throw new Error("Failed to make server request, no server configured")
    }

    const makeRequest = fetchBaseQuery({
      baseUrl: new URL(`/api/${apiVersion}`, server.baseUrl).toString(),
      async prepareHeaders(headers) {
        if (extraOptions?.auth === false) return

        const accessToken = await SecureStore.getItemAsync(
          `server.${server.uuid}.token`,
        )
        if (!accessToken) return

        headers.set("Authorization", `Bearer ${accessToken}`)

        return headers
      },
      // We use token based auth on mobile. We want to
      // prompt users to log in and produce a mobile app token
      // after upgrading, so we specifically prevent sending
      // cookies, even if there was a valid cookie on
      // device from the v1 auth system
      credentials: "omit",
    })

    return makeRequest(requestArgs, baseQueryApi, extraOptions ?? {})
  },
  endpoints: (build) => ({
    getServerInfo: build.query<PublicServerInfo, { serverUuid: UUID }>({
      query: ({ serverUuid }) => ({
        url: "/server/public",
        serverUuid,
      }),
      extraOptions: { auth: false },
    }),
    getProgressV3: build.query<
      ProgressionDocument,
      { bookUuid: UUID; serverUuid: UUID; format: ProgressFormat }
    >({
      query: ({ bookUuid, serverUuid, format }) => ({
        url: `/books/${bookUuid}/progress?format=${format}`,
        serverUuid,
        apiVersion: "v3",
      }),
    }),
    updateProgressV3: build.mutation<
      ProgressionDocument,
      {
        bookUuid: UUID
        serverUuid: UUID
        format: ProgressFormat
        document: ProgressionDocument
      }
    >({
      query: ({ bookUuid, serverUuid, format, document }) => ({
        url: `/books/${bookUuid}/progress?format=${format}`,
        serverUuid,
        apiVersion: "v3",
        method: "POST",
        body: document,
      }),
    }),
    listBooks: build.query<BookWithRelations[], { serverUuid: UUID }>({
      query: ({ serverUuid }) => ({ url: "/books", serverUuid }),
    }),
    getBook: build.query<
      BookWithRelations,
      { serverUuid: UUID; bookUuid: UUID }
    >({
      query: ({ bookUuid, serverUuid }) => ({
        url: `/books/${bookUuid}`,
        serverUuid,
      }),
      async onCacheEntryAdded(
        { bookUuid, serverUuid },
        { cacheDataLoaded, dispatch },
      ) {
        const { data: book } = await cacheDataLoaded

        dispatch(
          serverApi.util.updateQueryData(
            "listBooks",
            { serverUuid },
            (draft) => {
              const draftBookIndex = draft.findIndex(
                (book) => book.uuid === bookUuid,
              )
              if (draftBookIndex === -1) {
                draft.push(book)
                return
              }
              draft.splice(draftBookIndex, 1, book)
            },
          ),
        )

        const useV3 =
          (await getProgressSyncVersion(dispatch, serverUuid)) === "v3"
        await upsertServerBooks([book], serverUuid, undefined, { useV3 })
      },
    }),
    updatePosition: build.mutation<
      null,
      {
        bookUuid: UUID
        serverUuid: UUID
        locator: ReadiumLocator
        timestamp: number
      }
    >({
      query: ({ bookUuid, serverUuid, locator, timestamp }) => ({
        url: `/books/${bookUuid}/positions`,
        serverUuid,
        method: "POST",
        body: {
          locator,
          timestamp,
        },
      }),
    }),
    getPosition: build.query<Position, { bookUuid: UUID; serverUuid: UUID }>({
      query: ({ bookUuid, serverUuid }) => ({
        url: `/books/${bookUuid}/positions`,
        serverUuid,
      }),
    }),
    listStatuses: build.query<Status[], { serverUuid: UUID }>({
      query: ({ serverUuid }) => ({
        url: `/statuses`,
        serverUuid,
      }),
    }),
    updateStatus: build.mutation<
      void,
      { bookUuid: UUID; serverUuid: UUID; statusUuid: UUID }
    >({
      query: ({ bookUuid, serverUuid, statusUuid }) => ({
        url: `/books/${bookUuid}/status`,
        serverUuid,
        method: "PUT",
        body: {
          status: statusUuid,
        },
      }),
    }),
  }),
})

const PROGRESS_SYNC_CACHE_MS = 60_000

type CachedProgressSyncVersion = {
  baseUrl: string
  expiresAt: number
  version: ServerApiVersion
}

const progressSyncCache = new Map<UUID, CachedProgressSyncVersion>()
const progressSyncProbes = new Map<UUID, Promise<ServerApiVersion>>()
let progressSyncCacheGeneration = 0

export function invalidateProgressSyncCapabilities() {
  progressSyncCacheGeneration += 1
  progressSyncCache.clear()
  progressSyncProbes.clear()
}

export async function getProgressSyncVersion(
  dispatch: AppDispatch,
  serverUuid: UUID,
  { force = false }: { force?: boolean } = {},
): Promise<ServerApiVersion> {
  try {
    const servers = await dispatch(
      localApi.endpoints.listServers.initiate(undefined, {
        forceRefetch: true,
        subscribe: false,
      }),
    ).unwrap()
    const server = servers.find((server) => server.uuid === serverUuid)
    if (!server) return "v2"

    const cached = progressSyncCache.get(serverUuid)
    if (
      !force &&
      cached?.baseUrl === server.baseUrl &&
      cached.expiresAt > Date.now()
    ) {
      return cached.version
    }

    if (force) progressSyncCache.delete(serverUuid)

    const pending = progressSyncProbes.get(serverUuid)
    if (pending) return pending

    const generation = progressSyncCacheGeneration
    const probe = (async () => {
      try {
        const info = await dispatch(
          serverApi.endpoints.getServerInfo.initiate(
            { serverUuid },
            { forceRefetch: true, subscribe: false },
          ),
        ).unwrap()
        const version: ServerApiVersion = info.capabilities.includes(
          "progress-sync/v3",
        )
          ? "v3"
          : "v2"

        if (generation === progressSyncCacheGeneration) {
          progressSyncCache.set(serverUuid, {
            baseUrl: server.baseUrl,
            expiresAt: Date.now() + PROGRESS_SYNC_CACHE_MS,
            version,
          })
        }

        return version
      } catch {
        return "v2"
      }
    })()

    progressSyncProbes.set(serverUuid, probe)
    try {
      return await probe
    } finally {
      if (progressSyncProbes.get(serverUuid) === probe) {
        progressSyncProbes.delete(serverUuid)
      }
    }
  } catch {
    return "v2"
  }
}

export async function refreshProgressSyncCapabilities(
  dispatch: AppDispatch,
): Promise<void> {
  invalidateProgressSyncCapabilities()

  try {
    const { data: servers = [] } = await dispatch(
      localApi.endpoints.listServers.initiate(undefined, {
        forceRefetch: true,
        subscribe: false,
      }),
    )

    await Promise.all(
      servers.map(({ uuid }) =>
        getProgressSyncVersion(dispatch, uuid, { force: true }),
      ),
    )
  } catch {
    return
  }
}

export const { useListBooksQuery, useLazyGetBookQuery } = serverApi

export function getDownloadUrl(
  baseUrl: string,
  bookUuid: string,
  format: "readaloud" | "audiobook" | "ebook",
) {
  const url = new URL(`/api/v2/books/${bookUuid}/files`, baseUrl)
  url.searchParams.append("format", format)
  return url.toString()
}

export const COVER_SIZES = {
  text: { width: 232, height: 352 },
  audio: { width: 232, height: 232 },
} as const

export function getImageUrl(baseUrl: string, sha256: string, size: number) {
  const url = new URL(`/api/v2/images/${sha256}`, baseUrl)
  url.searchParams.append("s", Math.round(size).toString())
  return url.toString()
}

export function getCoverUrl(
  baseUrl: string,
  book: {
    uuid: string
    textCoverSha256: string | null
    audioCoverSha256: string | null
    serverUpdatedAt: string | null
  },
  kind: "text" | "audio",
): string {
  const sha256 = kind === "text" ? book.textCoverSha256 : book.audioCoverSha256

  if (sha256 === null) {
    return getLegacyCoverUrl(baseUrl, book.uuid, {
      width: COVER_SIZES[kind].width,
      height: COVER_SIZES[kind].height,
      audio: kind === "audio",
      serverUpdatedAt: book.serverUpdatedAt,
    })
  }

  return getImageUrl(
    baseUrl,
    sha256,
    Math.max(COVER_SIZES[kind].height, COVER_SIZES[kind].width),
  )
}

export function getLegacyCoverUrl(
  baseUrl: string,
  bookUuid: string,
  {
    height,
    width,
    audio = false,
    serverUpdatedAt,
  }: {
    height?: number
    width?: number
    audio?: boolean
    serverUpdatedAt?: string | null
  } = {},
) {
  const url = new URL(`/api/v2/books/${bookUuid}/cover`, baseUrl)

  if (audio) {
    url.searchParams.append("audio", "true")
  }
  if (height) {
    url.searchParams.append("h", height.toString())
  }
  if (width) {
    url.searchParams.append("w", width.toString())
  }
  if (serverUpdatedAt) {
    url.searchParams.append("v", new Date(serverUpdatedAt).valueOf().toString())
  }
  return url.toString()
}
