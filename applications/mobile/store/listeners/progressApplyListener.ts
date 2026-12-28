import { getProgression } from "@/database/progressions"
import { getBookPosition } from "@/database/positions"
import { deepEquals } from "@/deepEquals"
import { Storyteller } from "@/modules/readium"
import { serverProgressApplied, type ProgressPlayback } from "@/store/actions"
import { type AppDispatch, type RootState } from "@/store/appState"
import { localApi } from "@/store/localApi"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

import { startAppListening } from "./listenerMiddleware"

type ApplyListenerApi = {
  dispatch: AppDispatch
  getState: () => RootState
}

async function isCurrentApplication(
  action: ReturnType<typeof serverProgressApplied>,
): Promise<boolean> {
  const { bookUuid, format, locator, timestamp, updatePosition } =
    action.payload
  if (updatePosition === false) {
    const record = await getProgression(bookUuid, format)
    return (
      !!record &&
      Date.parse(record.modified) === timestamp &&
      deepEquals(record.locator, locator)
    )
  }

  const position = await getBookPosition(bookUuid)
  return (
    !!position &&
    position.timestamp === timestamp &&
    deepEquals(position.locator, locator)
  )
}

async function seekAppliedPlayback(
  bookUuid: UUID,
  playback: ProgressPlayback,
  isCurrent: () => Promise<boolean>,
) {
  if (playback.clipLocator) {
    try {
      const clip = await Storyteller.getClip(bookUuid, playback.clipLocator)
      if (clip && !playback.audio) {
        if (!(await isCurrent())) return
        await Storyteller.seekTo(clip.relativeUrl, clip.start, true)
        return
      }
    } catch {
      if (!playback.audio) return
    }
  }

  if (playback.audio) {
    if (!(await isCurrent())) return
    await Storyteller.seekTo(
      playback.audio.relativeUrl,
      playback.audio.position,
      true,
    )
  }
}

export async function handleServerProgressApplied(
  action: ReturnType<typeof serverProgressApplied>,
  listenerApi: ApplyListenerApi,
) {
  const { bookUuid, format, readerLocator, playback } = action.payload
  const updatePosition = action.payload.updatePosition ?? true

  if (!(await isCurrentApplication(action))) return

  if (updatePosition) {
    await listenerApi
      .dispatch(
        localApi.endpoints.getBook.initiate(
          { uuid: bookUuid },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap()
      .catch(() => null)

    if (!(await isCurrentApplication(action))) return
  }

  const current = listenerApi.getState().bookshelf
  if (
    current.currentlyPlayingBookUuid !== bookUuid ||
    current.currentlyPlayingFormat !== format
  ) {
    return
  }

  if (!(await isCurrentApplication(action))) return
  if (updatePosition && readerLocator) {
    listenerApi.dispatch(
      bookshelfSlice.actions.readerLocatorChanged({
        bookUuid,
        format,
        locator: readerLocator,
      }),
    )
  }
  if (!playback) return

  try {
    await seekAppliedPlayback(bookUuid, playback, () =>
      isCurrentApplication(action),
    )
  } catch {
    return
  }
}

startAppListening({
  actionCreator: serverProgressApplied,
  effect: async (action, listenerApi) => {
    await handleServerProgressApplied(action, listenerApi)
  },
})
