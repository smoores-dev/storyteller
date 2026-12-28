import { isAnyOf } from "@reduxjs/toolkit"

import { type ProgressFormat } from "@/database/schema"
import {
  Storyteller,
  buildAudiobookLocator,
  getClip,
  getFragment,
} from "@/modules/readium"
import {
  type ReadiumLocator,
  type StorytellerTrack,
} from "@/modules/readium/src/Readium.types"
import {
  bookDoubleTapped,
  bookLocatorChanged,
  bookmarkPressed,
  miniPlayerSliderChapterPositionChanged,
  navItemPressed,
  nextTrackPressed,
  playerClipChanged,
  playerPositionSeeked,
  playerTotalPositionSeeked,
  playerTrackChanged,
  prevTrackPressed,
  returnToPreviousPosition,
  serverPositionUpdated,
} from "@/store/actions"
import { localApi } from "@/store/localApi"
import { flushProgressUpload } from "@/store/progressSync"
import {
  getCurrentlyPlayingBookUuid,
  getCurrentlyPlayingFormat,
  getIsPlaying,
  getReturnToPosition,
} from "@/store/selectors/bookshelfSelectors"
import { bookshelfSlice } from "@/store/slices/bookshelfSlice"
import { type UUID } from "@/uuid"

import { startAppListening } from "./listenerMiddleware"

const matchReaderLocatorUpdate = isAnyOf(
  bookDoubleTapped,
  miniPlayerSliderChapterPositionChanged,
  bookLocatorChanged,
  serverPositionUpdated,
  navItemPressed,
  bookmarkPressed,
  returnToPreviousPosition,
)

startAppListening({
  matcher: matchReaderLocatorUpdate,
  effect: async (action, listenerApi) => {
    let bookUuid: UUID
    let format: ProgressFormat
    let locator: ReadiumLocator
    let timestamp: number

    if (action.type === returnToPreviousPosition.type) {
      const {
        bookUuid: uuid,
        format: actionFormat,
        timestamp: ts,
      } = action.payload as ReturnType<
        typeof returnToPreviousPosition
      >["payload"]
      bookUuid = uuid
      format = actionFormat
      timestamp = ts
      const returnPos = getReturnToPosition(
        listenerApi.getOriginalState(),
        bookUuid,
      )
      if (!returnPos) return
      locator = returnPos.locator
    } else {
      ;({ bookUuid, format, locator, timestamp } = action.payload)
    }

    const updatePositionPromise = listenerApi.dispatch(
      localApi.endpoints.updatePosition.initiate(
        {
          bookUuid,
          format,
          locator,
          timestamp,
        },
        { track: false },
      ),
    )

    await updatePositionPromise.unwrap()

    const book = await listenerApi
      .dispatch(
        localApi.endpoints.getBook.initiate(
          { uuid: bookUuid },
          { subscribe: false },
        ),
      )
      .unwrap()

    if (!book) return

    const currentlyPlaying = getCurrentlyPlayingBookUuid(listenerApi.getState())
    if (bookUuid !== currentlyPlaying) return

    let positions: ReadiumLocator[] | null = null
    if (format !== "audiobook") {
      positions = await listenerApi
        .dispatch(
          localApi.endpoints.getBookPositions.initiate(
            { bookUuid, format },
            { forceRefetch: false, subscribe: false },
          ),
        )
        .unwrap()
    }

    const clip = await getClip(book, format, locator, positions)

    if (!clip) return

    if (action.type === bookDoubleTapped.type) {
      await Storyteller.seekTo(clip.relativeUrl, clip.start + 0.01, true)
      await Storyteller.play(false)
    } else {
      await Storyteller.seekTo(clip.relativeUrl, clip.start, true)
    }
  },
})

const matchPlayerPositionUpdate = isAnyOf(
  playerTotalPositionSeeked,
  playerPositionSeeked,
  playerTrackChanged,
  nextTrackPressed,
  prevTrackPressed,
)

startAppListening({
  matcher: matchPlayerPositionUpdate,
  effect: async (action, listenerApi) => {
    listenerApi.unsubscribe()

    try {
      switch (action.type) {
        // case playerTotalPositionSeeked.type: {
        // const { progress } = action.payload

        // let skipTo = progress
        // let nextTrack = null

        // const tracks = await TrackPlayer.getQueue()

        // let acc = 0
        // for (let i = 0; i < tracks.length; i++) {
        //   const track = tracks[i]!
        //   acc += track.duration ?? 0
        //   if (acc > progress) break
        //   nextTrack = i
        //   skipTo -= track.duration ?? 0
        // }
        // if (nextTrack === null) return

        // await TrackPlayer.skip(nextTrack, skipTo)
        // break
        // }
        case playerPositionSeeked.type: {
          const { progress } = action.payload

          await Storyteller.skip(progress)
          break
        }
        case playerTrackChanged.type: {
          const { relativeUri, position } = action.payload
          await Storyteller.seekTo(relativeUri, position ?? 0)
          break
        }
        case nextTrackPressed.type: {
          await Storyteller.next()
          break
        }
        case prevTrackPressed.type: {
          await Storyteller.prev()
          break
        }
      }
    } finally {
      listenerApi.subscribe()
    }
  },
})

async function getLocatorFromTrackPosition(
  bookUuid: UUID,
  format: "ebook" | "readaloud" | "audiobook",
  track: StorytellerTrack,
  position: number,
): Promise<ReadiumLocator | undefined> {
  if (format !== "audiobook") {
    const fragment = await getFragment(bookUuid, track.relativeUri, position)
    return fragment?.locator
  }

  const tracks = await Storyteller.getTracks()
  return buildAudiobookLocator(tracks, track, position)
}

startAppListening({
  actionCreator: bookshelfSlice.actions.isPlayingChanged,
  effect: async (action, listenerApi) => {
    if (action.payload.isPlaying) return
    if (
      getIsPlaying(listenerApi.getOriginalState()) ===
      getIsPlaying(listenerApi.getState())
    )
      return

    listenerApi.unsubscribe()
    const currentBookUuid = getCurrentlyPlayingBookUuid(listenerApi.getState())
    const format = getCurrentlyPlayingFormat(listenerApi.getState())
    try {
      const currentTrack = await Storyteller.getCurrentTrack()
      if (!currentTrack) return

      const position = await Storyteller.getPosition()

      if (!currentBookUuid || !format) return

      const locator = await getLocatorFromTrackPosition(
        currentBookUuid,
        format,
        currentTrack,
        position,
      )

      if (!locator) return

      const payload = {
        bookUuid: currentBookUuid,
        format,
        locator: locator,
        timestamp: Date.now(),
      }

      await listenerApi
        .dispatch(
          localApi.endpoints.updatePosition.initiate(payload, { track: false }),
        )
        .unwrap()
    } finally {
      if (currentBookUuid && format) {
        flushProgressUpload(
          {
            dispatch: listenerApi.dispatch,
            getState: () => listenerApi.getState(),
          },
          currentBookUuid,
          format,
        )
      }
      listenerApi.subscribe()
    }
  },
})

startAppListening({
  actionCreator: playerClipChanged,
  effect: async (action, listenerApi) => {
    listenerApi.unsubscribe()
    try {
      const { clip } = action.payload
      const currentBookUuid = getCurrentlyPlayingBookUuid(
        listenerApi.getState(),
      )
      if (!currentBookUuid) return

      const format = getCurrentlyPlayingFormat(listenerApi.getState())
      if (!format) return

      const locator = clip.locator

      const payload = {
        bookUuid: currentBookUuid,
        format,
        locator: locator,
        timestamp: Date.now(),
      }

      await listenerApi
        .dispatch(
          localApi.endpoints.updatePosition.initiate(payload, { track: false }),
        )
        .unwrap()
    } finally {
      listenerApi.subscribe()
    }
  },
})
