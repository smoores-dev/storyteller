import { backfillProgression } from "@/database/progressions"
import { type ProgressFormat } from "@/database/schema"
import {
  bookClosed,
  databaseReady,
  progressSyncRequested,
} from "@/store/actions"
import { type AppDispatch, type RootState } from "@/store/appState"
import { localApi } from "@/store/localApi"
import {
  fetchProgressV3,
  flushProgressUpload,
  resumeProgressSync,
  scheduleProgressUpload,
  syncProgressV3,
  type ProgressSyncContext,
} from "@/store/progressSync"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

import { startAppListening } from "./listenerMiddleware"

function makeContext(
  dispatch: AppDispatch,
  getState: () => RootState,
): ProgressSyncContext {
  return { dispatch, getState }
}

export async function fetchAndSchedule(
  context: ProgressSyncContext,
  bookUuid: UUID,
  format: ProgressFormat,
) {
  await fetchProgressV3(context, bookUuid, format)
  await backfillProgression(bookUuid, format)
  scheduleProgressUpload(context, bookUuid, format)
}

startAppListening({
  actionCreator: databaseReady,
  effect: async (_, listenerApi) => {
    await syncProgressV3(
      makeContext(listenerApi.dispatch, () => listenerApi.getState()),
      { startup: true },
    )
  },
})

startAppListening({
  matcher: localApi.endpoints.updatePosition.matchFulfilled,
  effect: async (action, listenerApi) => {
    const { bookUuid, format } = action.meta.arg.originalArgs
    scheduleProgressUpload(
      makeContext(listenerApi.dispatch, () => listenerApi.getState()),
      bookUuid,
      format,
    )
  },
})

startAppListening({
  actionCreator: progressSyncRequested,
  effect: async (action, listenerApi) => {
    const { bookUuid, format } = action.payload
    await fetchAndSchedule(
      makeContext(listenerApi.dispatch, () => listenerApi.getState()),
      bookUuid,
      format,
    )
  },
})

startAppListening({
  actionCreator: bookshelfSlice.actions.bookOpened,
  effect: async (action, listenerApi) => {
    const previous = listenerApi.getOriginalState().bookshelf
    if (
      previous.currentlyPlayingBookUuid &&
      previous.currentlyPlayingFormat &&
      (previous.currentlyPlayingBookUuid !== action.payload.bookUuid ||
        previous.currentlyPlayingFormat !== action.payload.format)
    ) {
      flushProgressUpload(
        makeContext(listenerApi.dispatch, () => listenerApi.getState()),
        previous.currentlyPlayingBookUuid,
        previous.currentlyPlayingFormat,
      )
    }

    await fetchAndSchedule(
      makeContext(listenerApi.dispatch, () => listenerApi.getState()),
      action.payload.bookUuid,
      action.payload.format,
    )
  },
})

startAppListening({
  actionCreator: bookClosed,
  effect: async (action, listenerApi) => {
    const { bookUuid, format } = action.payload
    flushProgressUpload(
      makeContext(listenerApi.dispatch, () => listenerApi.getState()),
      bookUuid,
      format,
    )
  },
})

startAppListening({
  actionCreator: bookshelfSlice.actions.miniPlayerWidgetSwiped,
  effect: async (_, listenerApi) => {
    const { currentlyPlayingBookUuid, currentlyPlayingFormat } =
      listenerApi.getOriginalState().bookshelf
    if (!currentlyPlayingBookUuid || !currentlyPlayingFormat) return
    flushProgressUpload(
      makeContext(listenerApi.dispatch, () => listenerApi.getState()),
      currentlyPlayingBookUuid,
      currentlyPlayingFormat,
    )
  },
})

startAppListening({
  actionCreator: bookshelfSlice.actions.bookDeleted,
  effect: async (action, listenerApi) => {
    const current = listenerApi.getOriginalState().bookshelf
    if (
      current.currentlyPlayingBookUuid !== action.payload.bookUuid ||
      !current.currentlyPlayingFormat
    ) {
      return
    }
    flushProgressUpload(
      makeContext(listenerApi.dispatch, () => listenerApi.getState()),
      action.payload.bookUuid,
      current.currentlyPlayingFormat,
    )
  },
})

startAppListening({
  matcher: localApi.util.invalidateTags.match,
  effect: async (action, listenerApi) => {
    const invalidatesServers = action.payload.some(
      (tag) =>
        tag === "Servers" ||
        (tag !== null && typeof tag === "object" && tag.type === "Servers"),
    )
    if (!invalidatesServers) return
    await resumeProgressSync(
      makeContext(listenerApi.dispatch, () => listenerApi.getState()),
    )
  },
})
