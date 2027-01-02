import { isAnyOf } from "@reduxjs/toolkit"

import { getAudiobookLocator, getFragmentForClip } from "@/reader/BookService"
import { withActiveFrame } from "@/reader/frameUtils"
import { isSameChapter, isSameLocator } from "@/reader/locators"
import { isTrackOfBook, readerPlayer } from "@/services/AudioPlayerService"
import {
  bookLocatorChanged,
  pauseButtonPressed,
  pauseShortCutPressed,
  playButtonPressed,
  playShortCutPressed,
  playerPositionSeeked,
  playerPositionUpdated,
  playerTotalPositionSeeked,
  playerTrackChanged,
  requestHighlightUpdate,
  syncPosition,
  textNavigatedFromAudio,
} from "@/store/actions"
import { getPublication } from "@/store/readerRegistry"
import { selectPreference } from "@/store/slices/preferencesSlice"
import {
  readingSessionSlice,
  selectCurrentBook,
  selectCurrentLocator,
  selectIsSyncing,
  selectReadingMode,
} from "@/store/slices/readingSessionSlice"

import {
  clearHighlight,
  getClipForLocator,
  getClipNearLocator,
  getGuideForTrack,
} from "./helpers"
import { startAppListening } from "./listenerMiddleware"
const matchBookLocatorUpdate = isAnyOf(bookLocatorChanged)

startAppListening({
  matcher: matchBookLocatorUpdate,
  effect: async (action, listenerApi) => {
    const isSyncing = selectIsSyncing(listenerApi.getState())
    if (!isSyncing) return

    const { bookUuid, locator } = action.payload
    const book = selectCurrentBook(listenerApi.getState())

    if (bookUuid !== book?.uuid) return

    listenerApi.cancelActiveListeners()

    const clip = action.payload.findNearest
      ? await getClipNearLocator(locator)
      : await getClipForLocator(locator)
    listenerApi.throwIfCancelled()

    if (!clip) return

    const tracks = readerPlayer().getQueue()
    const trackIndex = tracks.findIndex(
      (track) => track.relativeUrl === clip.audioResource,
    )

    if (trackIndex !== -1) {
      const wasPlaying = readerPlayer().getState().playing
      await readerPlayer().skip(trackIndex, clip.start)
      const isReadHere = isSameChapter(clip.href, locator.href)
      if (isReadHere && (wasPlaying || action.payload.resumePlayback)) {
        await readerPlayer().play()
      }
    }
  },
})

const matchManualPlayerPositionUpdate = isAnyOf(
  playerTotalPositionSeeked,
  playerPositionSeeked,
  playerTrackChanged,
)

// handle UI-initiated audio control actions
startAppListening({
  matcher: matchManualPlayerPositionUpdate,
  effect: async (action, listenerApi) => {
    switch (action.type) {
      case playerTotalPositionSeeked.type: {
        const { progress } = action.payload

        let skipTo = progress
        let nextTrack = null

        const tracks = readerPlayer().getQueue()

        let acc = 0
        for (let i = 0; i < tracks.length; i++) {
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          const track = tracks[i]!
          acc += track.duration ?? 0
          if (acc > progress) break
          nextTrack = i
          skipTo -= track.duration ?? 0
        }
        if (nextTrack === null) return

        await readerPlayer().skip(nextTrack, skipTo)
        break
      }
      case playerPositionSeeked.type: {
        const { progress } = action.payload
        readerPlayer().seekTo(progress)
        break
      }
      case playerTrackChanged.type: {
        const { index, start } = action.payload
        await readerPlayer().skip(index, start)
        break
      }
    }

    // notify that audio position changed (may trigger text sync)
    listenerApi.dispatch(playerPositionUpdated())
  },
})

async function getLocatorAtPlayer(position: number) {
  const publication = getPublication()
  const track = readerPlayer().getActiveTrack()
  if (!publication || !track) {
    return null
  }

  const [guide] =
    (await getGuideForTrack(publication, track.relativeUrl, position)) ?? []
  const fragment =
    guide && (await getFragmentForClip(guide, track.relativeUrl, position))
  if (!fragment) {
    console.warn("No text for audio position", track.relativeUrl, position)
    return null
  }

  return fragment.locator ?? null
}

const matchPlayerUpdatedOrPaused = isAnyOf(playerPositionUpdated)

// sync the text position to the audio position when audio position changes regularly
startAppListening({
  matcher: matchPlayerUpdatedOrPaused,
  effect: async (_, listenerApi) => {
    listenerApi.unsubscribe()

    let queued = false as boolean // otherwise TS complains

    listenerApi
      .take((action) => {
        return action.type === playerPositionUpdated.type
      })
      .then(() => {
        queued = true
      })
      .catch(() => {
        queued = false
      })

    try {
      const currentTrack = readerPlayer().getActiveTrack()
      const mode = selectReadingMode(listenerApi.getState())

      if (!currentTrack) return

      const currentBook = selectCurrentBook(listenerApi.getState())
      if (!currentBook) {
        return
      }

      if (!isTrackOfBook(currentTrack, currentBook.uuid)) {
        return
      }

      const { position: rawPosition } = readerPlayer().getProgress()
      const offset = selectPreference(listenerApi.getState(), "syncOffset")
      const position = rawPosition + offset

      if (mode === "audiobook") {
        const locator = getAudiobookLocator(
          position,
          readerPlayer().getState().trackIndex,
          readerPlayer().getQueue(),
        )
        if (!locator) {
          return
        }

        listenerApi.dispatch(
          syncPosition({
            bookUuid: currentBook.uuid,
            locator,
            timestamp: Date.now(),
          }),
        )
        return
      }

      const locator = await getLocatorAtPlayer(position)
      if (!locator) {
        return
      }

      listenerApi.throwIfCancelled()

      const isSyncing = selectIsSyncing(listenerApi.getState())

      if (isSyncing && locator.locations.fragments?.[0]) {
        listenerApi.dispatch(
          requestHighlightUpdate({
            locator,
          }),
        )
      }

      const currentLocator = selectCurrentLocator(listenerApi.getState())

      // always sync position for saving progress
      listenerApi.dispatch(
        syncPosition({
          bookUuid: currentBook.uuid,
          locator,
          timestamp: Date.now(),
        }),
      )

      if (!isSyncing) {
        return
      }

      // don't navigate if already at same location
      if (currentLocator && isSameLocator(currentLocator, locator)) {
        return
      }

      // navigate text to match audio using textNavigatedFromAudio
      // this action does NOT trigger audio update (no bookLocatorChanged dispatch)
      listenerApi.dispatch(textNavigatedFromAudio({ locator }))
    } finally {
      listenerApi.subscribe()
      if (queued) {
        listenerApi.dispatch(playerPositionUpdated())
      }
    }
  },
})

startAppListening({
  actionCreator: readingSessionSlice.actions.setSyncing,
  effect: async (action, listenerApi) => {
    if (!action.payload) {
      withActiveFrame((frame) => {
        clearHighlight(frame)
      })
      listenerApi.dispatch(
        readingSessionSlice.actions.updateCurrentlyHighlightedFragment(null),
      )
      return
    }

    if (selectIsSyncing(listenerApi.getOriginalState())) {
      return
    }

    const offset = selectPreference(listenerApi.getState(), "syncOffset")
    const locator = await getLocatorAtPlayer(
      readerPlayer().getProgress().position + offset,
    )
    const book = selectCurrentBook(listenerApi.getState())
    if (!locator || !book) {
      return
    }

    listenerApi.dispatch(requestHighlightUpdate({ locator }))
    listenerApi.dispatch(
      syncPosition({ bookUuid: book.uuid, locator, timestamp: Date.now() }),
    )
    listenerApi.dispatch(textNavigatedFromAudio({ locator }))
  },
})

const matchTogglePlay = isAnyOf(
  pauseButtonPressed,
  playButtonPressed,
  pauseShortCutPressed,
  playShortCutPressed,
)

startAppListening({
  matcher: matchTogglePlay,
  effect: async (_) => {
    if (readerPlayer().getState().playing) {
      readerPlayer().pause()
    } else {
      await readerPlayer().play()
    }
  },
})
