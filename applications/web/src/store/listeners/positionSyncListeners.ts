import { isSameLocator } from "@/reader/locators"
import { serverPositionUpdated, syncPosition } from "@/store/actions"
import { api, selectIsReadOnly } from "@/store/api"
import { preferencesSlice } from "@/store/slices/preferencesSlice"
import {
  readingSessionSlice,
  selectCurrentBook,
  selectCurrentLocator,
  selectReadingMode,
} from "@/store/slices/readingSessionSlice"

import { startAppListening } from "./listenerMiddleware"

const SAVE_INTERVAL_MS = 2_000

let lastSavedAt = 0

startAppListening({
  actionCreator: syncPosition,
  effect: async (action, listenerApi) => {
    const { bookUuid, locator, timestamp, noServer } = action.payload

    const currentLocator = selectCurrentLocator(listenerApi.getState())
    if (currentLocator && isSameLocator(locator, currentLocator)) {
      return
    }

    listenerApi.dispatch(
      readingSessionSlice.actions.updateLocator({ locator, timestamp }),
    )

    if (noServer) {
      return
    }

    listenerApi.cancelActiveListeners()
    const wait = lastSavedAt + SAVE_INTERVAL_MS - Date.now()
    if (wait > 0) {
      await listenerApi.delay(wait)
    }

    lastSavedAt = Date.now()

    try {
      if (!selectIsReadOnly(listenerApi.getState())) {
        await listenerApi
          .dispatch(
            api.endpoints.updatePosition.initiate({
              uuid: bookUuid,
              position: { locator, timestamp },
            }),
          )
          .unwrap()
      }

      const state = listenerApi.getState()
      if (
        selectCurrentBook(state)?.uuid === bookUuid &&
        selectReadingMode(state) !== "epub"
      ) {
        listenerApi.dispatch(
          preferencesSlice.actions.updatePreference({
            key: "currentlyListeningBookId",
            value: bookUuid,
            target: "global",
          }),
        )
      }

      listenerApi.dispatch(
        serverPositionUpdated({ bookUuid, locator, timestamp }),
      )
    } catch (error) {
      console.error("Failed to save the position", error)
    }
  },
})
