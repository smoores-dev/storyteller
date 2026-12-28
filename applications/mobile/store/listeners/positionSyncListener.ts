import { AppState } from "react-native"

import { getBook } from "@/database/books"
import { getDownloadedPositions } from "@/database/positions"
import { type ProgressFormat } from "@/database/schema"
import { getDirtyStatuses, setBookStatusClean } from "@/database/statuses"
import { logger } from "@/logger"
import { areLocatorsEqual } from "@/modules/readium"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { databaseReady, serverPositionUpdated } from "@/store/actions"
import { type AppDispatch, type RootState } from "@/store/appState"
import { localApi } from "@/store/localApi"
import { getPositionFormat } from "@/store/locatorFormat"
import {
  isV2UploadBlocked,
  syncProgressV3,
  type ProgressSyncContext,
} from "@/store/progressSync"
import { getProgressSyncVersion, serverApi } from "@/store/serverApi"
import { type UUID } from "@/uuid"

import { startAppListening } from "./listenerMiddleware"

async function getServerPositionFormat(
  bookUuid: UUID,
  locator: ReadiumLocator,
  state?: RootState,
): Promise<ProgressFormat | null> {
  const currentBookUuid = state?.bookshelf.currentlyPlayingBookUuid
  const currentFormat = state?.bookshelf.currentlyPlayingFormat
  if (currentBookUuid === bookUuid && currentFormat) return currentFormat

  return getPositionFormat(await getBook(bookUuid), locator)
}

export async function syncPositions(dispatch: AppDispatch, state?: RootState) {
  logger.debug("Syncing positions with server")

  const positions = await getDownloadedPositions()

  for (const position of positions) {
    const { bookUuid, timestamp, locator, serverUuid } = position
    const format = await getServerPositionFormat(bookUuid, locator, state)
    const version = await getProgressSyncVersion(dispatch, serverUuid!)

    if (await isV2UploadBlocked(bookUuid, format ?? undefined)) continue
    if (version === "v3") {
      logger.debug(`Skipping v2 position upload for v3 progress`)
      logger.debug({ bookUuid, format })
      continue
    }

    try {
      logger.debug(`Calling updatePosition`)
      logger.debug({ bookUuid, timestamp, locator })

      await dispatch(
        serverApi.endpoints.updatePosition.initiate(
          { bookUuid, serverUuid: serverUuid!, timestamp, locator },
          { track: false },
        ),
      ).unwrap()

      logger.debug("Wrote position to server")
    } catch (e) {
      if (
        typeof e === "object" &&
        e !== null &&
        "status" in e &&
        e.status === 409
      ) {
        try {
          logger.debug(
            "Position conflict, attempting to sync newer position from server",
          )
          const { locator: serverLocator, timestamp: serverTimestamp } =
            await dispatch(
              serverApi.endpoints.getPosition.initiate(
                {
                  bookUuid,
                  serverUuid: serverUuid!,
                },
                { forceRefetch: true, subscribe: false },
              ),
            ).unwrap()

          if (
            timestamp !== serverTimestamp ||
            !areLocatorsEqual(locator, serverLocator)
          ) {
            logger.debug(
              "Server position is different from local position, updating local position",
            )
            if (
              (await getProgressSyncVersion(dispatch, serverUuid!)) === "v3"
            ) {
              logger.debug("Ignoring v2 position for a v3-capable server")
            } else {
              const format = await getServerPositionFormat(
                bookUuid,
                serverLocator,
                state,
              )
              if (format) {
                dispatch(
                  serverPositionUpdated({
                    bookUuid,
                    format,
                    locator: serverLocator,
                    timestamp: serverTimestamp,
                  }),
                )
              } else {
                logger.debug("Ignoring v2 position with an ambiguous format")
              }
            }
          } else {
            logger.debug("Ignoring server update, equal to local position")
            logger.debug(serverLocator)
          }
        } catch (getError) {
          logger.debug(`Failed to get new position`)
          logger.debug(getError)
          // Ignore any errors here; we'll retry again at the next interval anyway
        }
      } else {
        logger.debug(`Failed to call updatePosition`)
        logger.debug(e)
      }
    }
  }
}

export async function syncStatuses(dispatch: AppDispatch) {
  const statuses = await getDirtyStatuses()

  for (const status of statuses) {
    const book = await getBook(status.bookUuid)

    if (!book?.serverUuid) {
      continue
    }

    try {
      const serverStatuses = await dispatch(
        serverApi.endpoints.listStatuses.initiate(
          { serverUuid: book.serverUuid },
          { forceRefetch: false, subscribe: false },
        ),
      ).unwrap()

      const serverStatus = serverStatuses.find((s) => status.name === s.name)
      if (!serverStatus) continue

      await dispatch(
        serverApi.endpoints.updateStatus.initiate(
          {
            bookUuid: book.uuid,
            serverUuid: book.serverUuid,
            statusUuid: serverStatus.uuid,
          },
          { track: false },
        ),
      ).unwrap()

      await setBookStatusClean(book.uuid)
    } catch (e) {
      logger.debug(`Failed to call updateStatus`)
      logger.debug(e)
    }
  }
}

startAppListening({
  actionCreator: databaseReady,
  effect: async (_, listenerApi) => {
    listenerApi.unsubscribe()

    const { result } = listenerApi.fork(async (forkApi) => {
      const context: ProgressSyncContext = {
        dispatch: listenerApi.dispatch,
        getState: () => listenerApi.getState(),
      }
      // eslint-disable-next-line no-constant-condition
      while (true) {
        if (AppState.currentState === "active") {
          try {
            await syncPositions(listenerApi.dispatch, listenerApi.getState())
            await syncStatuses(listenerApi.dispatch)
            await syncProgressV3(context)
          } catch (e) {
            logger.error("Failed to sync with server")
            logger.error(e)
          }
        }

        await forkApi.delay(3_000)
      }
    })

    await result
  },
})

startAppListening({
  matcher: localApi.endpoints.updateStatus.matchFulfilled,
  effect: async (_, listenerApi) => {
    await syncStatuses(listenerApi.dispatch)
  },
})
