import {
  HttpFetcher,
  Link,
  Locator,
  Manifest,
  Publication,
} from "@readium/shared"

import { MediaType } from "@storyteller/media-types"

import type { BookWithRelations } from "@/database/books"
import {
  type GuideClip,
  type TocItem,
  getApiUrlFromResourceHref,
  getClip,
  getGuideClips,
  getLocatorForFragment,
  getLocatorWithClosestPositionAsync,
  getTocItemsWithLocator,
  translateLocator,
  traverseToc,
} from "@/reader/BookService"
import { getAudioChapters } from "@/reader/audioChapters"
import {
  type AudioTrack,
  isTrackOfBook,
  readerPlayer,
} from "@/services/AudioPlayerService"
import { syncPosition } from "@/store/actions"
import { api } from "@/store/api"
import {
  type AudioTextMap,
  type TextAudioMap,
  clearRegistry,
  registerAudioToTextMap,
  registerGuide,
  registerPositions,
  registerPublication,
  registerTextToAudioMap,
  registerTocItems,
} from "@/store/readerRegistry"
import {
  loadPerBookPreferencesFromStorage,
  preferencesSlice,
  selectPreference,
} from "@/store/slices/preferencesSlice"
import {
  readingSessionSlice,
  selectCurrentBook,
  selectCurrentLocator,
  selectReadingMode,
} from "@/store/slices/readingSessionSlice"
import { getCoverUrl } from "@/store/urls"
import { createCacheBustingFetch } from "@/utils/cacheBustingFetch"
import type { UUID } from "@/uuid"

import {
  findNearestGuide,
  getClipNearLocator,
  locateClips,
  readText,
  resolveHrefLocator,
} from "./helpers"
import { startAppListening } from "./listenerMiddleware"

type NarrationMaps = {
  textToAudioMap: TextAudioMap
  audioToTextMap: AudioTextMap
  clipsByText: Map<string, GuideClip[]>
}

export async function registerMaps(
  publication: Publication,
): Promise<NarrationMaps> {
  const findAllGuides = await Promise.all(
    publication.readingOrder.items.map(async (item) => {
      const link = publication.linkWithHref(item.href)

      if (!link) return { link: null, clips: null }
      // don't fetch guide if no alternates have been provided (ie there is no guide)
      if (!link.alternates || link.alternates.items.length === 0) {
        return { link: null, clips: null }
      }

      try {
        const guide = await publication.guideForLink(link)
        if (!guide)
          return {
            link,
            clips: null,
          }
        if (!guide.guided || guide.guided.length === 0) return null

        const clips = getGuideClips(guide).map((clip) => ({
          ...clip,
          type: item.type ?? MediaType.OCTET_STREAM.mime,
        }))

        return {
          link,
          clips,
        }
      } catch (error) {
        if (
          error instanceof Error &&
          error.message.includes("failed with HTTP status code 404")
        ) {
          return {
            link,
            clips: null,
          }
        }
        throw error
      }
    }),
  )

  const textToAudioMap = findAllGuides
    .filter(
      (guide) =>
        guide !== null && guide.clips != null && guide.clips.length > 0,
    )
    .reduce<TextAudioMap>((acc, guide) => {
      if (!guide) return acc
      let totalDuration = 0

      let textMap = acc.get(guide.link?.href ?? "")
      if (!textMap) {
        textMap = { totalDuration: 0, clips: new Map() }
        acc.set(guide.link?.href ?? "", textMap)
      }

      guide.clips?.forEach((clip) => {
        if (!clip.audioResource) return

        let clipMap = textMap.clips.get(clip.audioResource)
        const { start: clipStart, end: clipEnd } = clip
        const clipDuration = clipEnd > clipStart ? clipEnd - clipStart : 0
        totalDuration += clipDuration
        if (!clipMap) {
          clipMap = {
            href: clip.audioResource,
            duration: clipDuration,
            start: clipStart,
            end: clipEnd,
            type: clip.type,
          }
          textMap.clips.set(clip.audioResource, clipMap)
          return
        }

        clipMap.duration += clipDuration
        if (clipMap.end < clipEnd) {
          clipMap.end = clipEnd
        }
        if (clipMap.start > clipStart) {
          clipMap.start = clipStart
        }
      })

      textMap.totalDuration = totalDuration

      return acc
    }, new Map())

  const audioToTextMap = new Map() as AudioTextMap

  // collect all segments for each audio file from the original guide clips
  // we need to go back to the original clips to get the time information
  const audioSegments = new Map<
    string,
    Array<{ startTime: number; endTime: number; textHref: string }>
  >()

  for (const guideData of findAllGuides) {
    if (
      !guideData ||
      !guideData.link ||
      guideData.clips === null ||
      guideData.clips.length === 0
    )
      continue

    const textHref = guideData.link.href

    for (const clip of guideData.clips) {
      if (!clip.audioResource) continue

      const existingSegments = audioSegments.get(clip.audioResource)
      if (!existingSegments) {
        audioSegments.set(clip.audioResource, [])
      }

      const segments = audioSegments.get(clip.audioResource)
      if (segments) {
        segments.push({
          startTime: clip.start,
          endTime: clip.end,
          textHref,
        })
      }
    }
  }

  for (const [audioHref, segments] of audioSegments) {
    // sort segments by start time
    segments.sort((a, b) => a.startTime - b.startTime)

    const start = segments[0]?.startTime ?? 0
    const end = segments.reduce(
      (latest, segment) => Math.max(latest, segment.endTime),
      0,
    )

    const type =
      textToAudioMap.get(segments[0]?.textHref ?? "")?.clips.get(audioHref)
        ?.type ?? MediaType.OCTET_STREAM.mime

    audioToTextMap.set(audioHref, {
      duration: end - start,
      start,
      end,
      segments,
      type,
    })
  }

  registerTextToAudioMap(textToAudioMap)
  registerAudioToTextMap(audioToTextMap)

  const clipsByText = new Map(
    findAllGuides.map((guide) => [guide?.link?.href ?? "", guide?.clips ?? []]),
  )
  return { textToAudioMap, audioToTextMap, clipsByText }
}

export class PublicationLoadError extends Error {
  errorType: string

  constructor(message: string, errorType: string) {
    super(message)
    this.name = "PublicationLoadError"
    this.errorType = errorType
  }
}

async function loadPublication(
  book: BookWithRelations,
  mode: "epub" | "audiobook" | "readaloud",
) {
  const currentUrl = new URL(window.location.href)
  const r = mode === "audiobook" ? "listen" : "read"

  const publicationUrl = new URL(
    `/api/v2/books/${book.uuid}/${r}/manifest.json`,
    currentUrl.origin,
  )

  const fetcher = new HttpFetcher(
    createCacheBustingFetch({ book: book }),
    publicationUrl.toString(),
  )

  const manifestLink = new Link({ href: "manifest.json" })

  try {
    const fetched = fetcher.get(manifestLink)
    const selfLink = (await fetched.link()).toURL(publicationUrl.toString())
    if (!selfLink) {
      throw new PublicationLoadError(
        "Failed to get self link",
        "internal_error",
      )
    }
    const response = await fetched.readAsJSON()
    // oxlint-disable-next-line typescript/no-unnecessary-type-assertion -- tsgolint treats the cast as unnecessary but it still narrows the type
    const manifest = Manifest.deserialize(response as string)
    if (!manifest) {
      throw new PublicationLoadError(
        "Failed to deserialize manifest",
        "internal_error",
      )
    }

    manifest.setSelfLink(selfLink)

    const publication = new Publication({
      manifest: manifest,
      fetcher: fetcher,
    })

    const positions = await publication.positionsFromManifest()
    const tocItems = getTocItemsWithLocator(publication, positions)

    return { publication, positions, tocItems }
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("failed with HTTP status code 404")
    ) {
      const errorBody = (await fetch(publicationUrl.toString(), {
        cache: "no-cache",
      }).then((res) => res.json().catch(() => null))) as {
        error?: string
        message?: string
      } | null

      if (errorBody?.error) {
        throw new PublicationLoadError(
          errorBody.message ?? "Failed to load book",
          errorBody.error,
        )
      }

      throw new PublicationLoadError("Book file not found", "book_not_found")
    }
    throw error
  }
}

function generateTracksForAudiobook(
  publication: Publication,
  bookUuid: UUID,
  bookTitle: string,
  authors: string,
  updatedAt: Date,
): AudioTrack[] {
  return publication.readingOrder.items.map((item, idx) => {
    return {
      id: item.href,

      src: getApiUrlFromResourceHref(bookUuid, item.href, "listen"),
      url: getApiUrlFromResourceHref(bookUuid, item.href, "listen"),
      relativeUrl: item.href,
      title: item.title ?? `Track ${idx + 1}`,
      artist: authors,
      artwork: new URL(
        getCoverUrl(bookUuid, {
          audio: true,
          height: 64,
          width: 64,
          updatedAt: updatedAt,
        }),
        window.location.origin,
      ).toString(),
      album: bookTitle,
      duration: item.duration ?? 0,
      type: item.type ?? MediaType.OCTET_STREAM.mime,
      start: Number(item.properties?.otherProperties["start"] ?? 0),
      end: Number(
        item.properties?.otherProperties["end"] ?? item.duration ?? 0,
      ),
    } satisfies AudioTrack
  })
}

function getSharedTocItems(tocItems: TocItem[]) {
  const textHrefs = tocItems.map(({ href }) => href.split("#")[0])
  return tocItems.filter(
    (_, index) =>
      textHrefs.indexOf(textHrefs[index]) !==
      textHrefs.lastIndexOf(textHrefs[index]),
  )
}

async function readSharedTexts(publication: Publication, tocItems: TocItem[]) {
  const hrefs = new Set(
    getSharedTocItems(tocItems).map(({ href }) => href.split("#")[0] ?? href),
  )
  const texts = await Promise.all(
    Array.from(
      hrefs,
      async (href) => [href, await readText(publication, href)] as const,
    ),
  )
  return new Map(texts)
}

async function locateSharedTocItems(
  tocItems: TocItem[],
  texts: ReadonlyMap<string, string | null>,
) {
  const locators = new Map<string, Locator>()
  for (const { id, href } of getSharedTocItems(tocItems)) {
    const [textHref = href, fragment] = href.split("#")
    const content = texts.get(textHref)
    if (!content || !fragment) {
      continue
    }

    const locator = await getLocatorForFragment(textHref, fragment, {
      href: textHref,
      content,
    })
    if (locator?.locations.fragments?.[0]) {
      locators.set(id, locator)
    }
  }

  return tocItems.map((item) => ({
    ...item,
    locator: locators.get(item.id) ?? item.locator,
  }))
}

function getHeadingClips(
  tocItems: TocItem[],
  texts: ReadonlyMap<string, string | null>,
  clipsByText: ReadonlyMap<string, GuideClip[]>,
) {
  const headingClips = new Map<string, GuideClip>()
  for (const [textHref, content] of texts) {
    const { offsetOf, firstClipFrom } = locateClips(
      content ?? "",
      clipsByText.get(textHref) ?? [],
    )
    for (const { href } of tocItems) {
      const [itemHref, fragment] = href.split("#")
      if (itemHref !== textHref) {
        continue
      }

      const offset = fragment ? offsetOf(fragment) : 0
      const clip = offset === undefined ? null : firstClipFrom(offset)
      if (clip) {
        headingClips.set(href, clip)
      }
    }
  }

  return headingClips
}

function generateTracksForReadaloud(
  publication: Publication,
  bookUuid: UUID,
  bookTitle: string,
  authors: string,
  updatedAt: Date,
  { textToAudioMap, audioToTextMap, clipsByText }: NarrationMaps,
  tocItems: TocItem[],
  texts: ReadonlyMap<string, string | null>,
): AudioTrack[] {
  const audioHrefToChapterTitle = new Map<
    string,
    { title: string; tocItem: TocItem }
  >()

  traverseToc(publication.toc?.items ?? [], (item, level) => {
    if (!item.title) {
      return
    }

    let z = textToAudioMap.get(item.href)
    if (!z?.clips) {
      // try without the #
      z = textToAudioMap.get(item.href.split("#")[0] ?? "")
      if (!z?.clips) {
        return
      }
    }

    const entries = Array.from(z.clips.entries())
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i]
      if (!entry) {
        continue
      }

      const [audioHref] = entry
      const title =
        z.clips.size > 1
          ? `${item.title} [${i + 1}/${z.clips.size}]`
          : item.title

      const existingEntry = audioHrefToChapterTitle.get(audioHref)
      if (existingEntry) {
        continue
      }

      audioHrefToChapterTitle.set(audioHref, {
        title,
        tocItem: {
          id: "xxxxx",
          level,
          ...(item.serialize() as Omit<TocItem, "id" | "level">),
        },
      })
    }
  })

  const audioChapters = getAudioChapters(
    publication.readingOrder.items.map((item) => item.href),
    tocItems,
    textToAudioMap,
    getHeadingClips(tocItems, texts, clipsByText),
  )

  // map over audioToTextMap bc it's more likely to be in the correct order
  // it's at the very least in readaloud order, which the resources are not guaranteed to be
  const tracks = Array.from(audioToTextMap.entries()).map(
    ([track, additionalInfo], idx) => {
      const toc = audioHrefToChapterTitle.get(track)
      // const metadataForClip = metadata[track.href]
      const clipUrl = getApiUrlFromResourceHref(bookUuid, track)
      const title = toc?.title ?? toc?.tocItem.title ?? `Track ${idx + 1}`
      const chapters = audioChapters.get(track)

      return {
        id: track,
        src: clipUrl,
        url: clipUrl,
        href: track,
        tocItem: toc?.tocItem,
        album: bookTitle,
        artwork: new URL(
          getCoverUrl(bookUuid, {
            audio: false,
            height: 64,
            width: 64,
            updatedAt: updatedAt,
          }),
          window.location.origin,
        ).toString(),
        audioResource: track,
        relativeUrl: track,
        artist: authors || "Unknown Artist",
        title,
        chapters: chapters?.map((chapter) => ({
          ...chapter,
          title: chapter.title ?? (chapters.length > 1 ? bookTitle : title),
        })),
        duration: additionalInfo.duration,
        type: additionalInfo.type,
      } satisfies AudioTrack
    },
  )

  return tracks
}

startAppListening({
  actionCreator: readingSessionSlice.actions.startBook,
  effect: async (action, listenerApi) => {
    listenerApi.cancelActiveListeners()
    listenerApi.unsubscribe()

    clearRegistry()

    const { book } = action.payload
    const mode = selectReadingMode(listenerApi.getState())
    const isReplaced = () => {
      const state = listenerApi.getState()
      return (
        selectCurrentBook(state)?.uuid !== book.uuid ||
        selectReadingMode(state) !== mode
      )
    }

    const playingTrack = readerPlayer().getActiveTrack()
    if (
      playingTrack &&
      (mode === "epub" || !isTrackOfBook(playingTrack, book.uuid))
    ) {
      readerPlayer().pause()
    }

    try {
      const { publication, positions, tocItems } = await loadPublication(
        book,
        mode,
      )
      if (isReplaced()) {
        return
      }

      const preferences = loadPerBookPreferencesFromStorage(book.uuid) ?? {}
      listenerApi.dispatch(
        preferencesSlice.actions.initBookPreferences({
          preferences,
          bookId: book.uuid,
        }),
      )

      registerPublication(publication)
      registerPositions(positions)

      const sharedTexts = await readSharedTexts(publication, tocItems)
      registerTocItems(await locateSharedTocItems(tocItems, sharedTexts))

      const startMaps =
        action.payload.startHref && mode === "readaloud"
          ? await registerMaps(publication)
          : null
      const startLocator = action.payload.startHref
        ? await resolveHrefLocator(action.payload.startHref, mode, positions)
        : null
      if (isReplaced()) {
        return
      }

      listenerApi.dispatch(
        readingSessionSlice.actions.setStartLocator(startLocator),
      )
      if (startLocator) {
        listenerApi.dispatch(
          syncPosition({
            locator: startLocator,
            timestamp: Date.now(),
            bookUuid: book.uuid,
          }),
        )
      }

      listenerApi.dispatch(
        readingSessionSlice.actions.setPublicationLoading(false),
      )

      if (mode === "audiobook" || mode === "readaloud") {
        const authors = book.authors.map((a) => a.name).join(", ")

        const tracks =
          mode === "audiobook"
            ? generateTracksForAudiobook(
                publication,
                book.uuid,
                book.title,
                authors,
                new Date(book.updatedAt),
              )
            : generateTracksForReadaloud(
                publication,
                book.uuid,
                book.title,
                authors,
                new Date(book.updatedAt),
                startMaps ?? (await registerMaps(publication)),
                tocItems,
                sharedTexts,
              )
        if (isReplaced()) {
          return
        }

        if (tracks.length === 0) {
          console.error("No audio tracks found")
          return
        }

        const savedPosition = startLocator
          ? null
          : await listenerApi
              .dispatch(
                api.endpoints.getPosition.initiate(
                  { uuid: book.uuid },
                  { forceRefetch: true },
                ),
              )
              .unwrap()
              .catch((error: unknown) => {
                console.error("Failed to get saved position:", error)
                const { data } = api.endpoints.getPosition.select({
                  uuid: book.uuid,
                })(listenerApi.getState())
                return data ?? null
              })
        if (isReplaced()) {
          return
        }

        const playbackSpeed = selectPreference(
          listenerApi.getState(),
          "playbackSpeed",
        )
        const volume = selectPreference(listenerApi.getState(), "volume")

        if (mode === "audiobook") {
          const savedLocator =
            startLocator ??
            (savedPosition ? Locator.deserialize(savedPosition.locator) : null)
          if (!savedLocator) {
            await initializeAudioPlayer({
              tracks,
              startTrackIndex: 0,
              startPosition: 0,
              playbackSpeed,
              volume,
            })
            return
          }

          // possibly translate between audio and text locators
          const translatedLocator = translateLocator(savedLocator, mode)

          const currentTrackIndex = tracks.findIndex(
            (track) =>
              track.url ===
              getApiUrlFromResourceHref(
                book.uuid,
                translatedLocator.href,
                "listen",
              ),
          )

          const savedTime =
            translatedLocator.locations.fragments?.[0]?.split("=")[1]
          const position = savedTime ? parseFloat(savedTime) : 0

          await initializeAudioPlayer({
            tracks,
            startTrackIndex: currentTrackIndex !== -1 ? currentTrackIndex : 0,
            startPosition: !Number.isNaN(position) ? position : 0,
            playbackSpeed,
            volume,
          })
        }
        // readaloud or epub
        else {
          const locator =
            selectCurrentLocator(listenerApi.getState()) ??
            startLocator ??
            (savedPosition?.locator
              ? Locator.deserialize(savedPosition.locator) || null
              : null)

          const translatedLocator = locator
            ? translateLocator(locator, mode)
            : null

          const correctLocator = await getLocatorWithClosestPositionAsync(
            translatedLocator,
            positions,
          )

          const link = correctLocator
            ? publication.readingOrder.findWithHref(correctLocator.href)
            : null

          if (!link || !correctLocator) {
            console.error("No link found, starting at beginning")
            await initializeAudioPlayer({
              tracks,
              startTrackIndex: 0,
              startPosition: 0,
              playbackSpeed,
              volume,
            })
            return
          }

          const nearest = await findNearestGuide(publication, link)
          const guide = nearest?.guide ?? null

          listenerApi.dispatch(
            syncPosition({
              locator: correctLocator,
              timestamp: Date.now(),
              bookUuid: book.uuid,
              noServer: true,
            }),
          )

          if (!guide) {
            console.error("No guide found, starting at beginning")
            await initializeAudioPlayer({
              tracks,
              startTrackIndex: 0,
              startPosition: 0,
              playbackSpeed,
              volume,
            })
            return
          }

          registerGuide(guide)

          const clip =
            nearest?.link.href === link.href
              ? ((await getClipNearLocator(correctLocator)) ??
                getClip(guide, correctLocator))
              : getGuideClips(guide)[0]

          if (!clip) {
            console.error("No clip found, starting at beginning")
            await initializeAudioPlayer({
              tracks,
              startTrackIndex: 0,
              startPosition: 0,
              playbackSpeed,
              volume,
            })
            return
          }

          const clipIndex = tracks.findIndex(
            (c) => c["audioResource"] === clip.audioResource,
          )

          if (isReplaced()) {
            return
          }

          if (clipIndex === -1) {
            console.error("Track not found for clip, starting at beginning")
            await initializeAudioPlayer({
              tracks,
              startTrackIndex: 0,
              startPosition: 0,
              playbackSpeed,
              volume,
            })
            return
          }

          await initializeAudioPlayer({
            tracks,
            startTrackIndex: clipIndex,
            startPosition: clip.start,
            playbackSpeed,
            volume,
          })
        }
      }

      // eslint-disable-next-line no-console
    } catch (error) {
      if (error instanceof Error && error.message.includes("cancelled")) {
        // eslint-disable-next-line no-console
        console.log("Book opening cancelled (user opened another book)")
      } else if (error instanceof PublicationLoadError) {
        console.error("Failed to load book:", error)
        const errorType = [
          "book_not_found",
          "resource_not_found",
          "service_unavailable",
          "internal_error",
        ].includes(error.errorType)
          ? (error.errorType as
              | "book_not_found"
              | "resource_not_found"
              | "service_unavailable"
              | "internal_error")
          : "internal_error"
        listenerApi.dispatch(
          readingSessionSlice.actions.setReaderError({
            error: errorType,
            message: error.message,
          }),
        )
      } else {
        console.error("Failed to open book:", error)
        listenerApi.dispatch(
          readingSessionSlice.actions.setReaderError({
            error: "internal_error",
            message:
              error instanceof Error
                ? error.message
                : "An unexpected error occurred",
          }),
        )
      }
    } finally {
      listenerApi.subscribe()
      const requestedBook = selectCurrentBook(listenerApi.getState())
      listenerApi.dispatch(
        requestedBook && isReplaced()
          ? readingSessionSlice.actions.startBook({
              book: requestedBook,
              requestedMode: selectReadingMode(listenerApi.getState()),
            })
          : readingSessionSlice.actions.setPublicationLoading(false),
      )
    }
  },
})

async function initializeAudioPlayer({
  tracks,
  startTrackIndex,
  startPosition,
  playbackSpeed,
  volume,
}: {
  tracks: AudioTrack[]
  startTrackIndex: number
  startPosition: number
  playbackSpeed: number
  volume: number
}) {
  await readerPlayer().replacePlaylist(tracks, startTrackIndex, startPosition)
  readerPlayer().setPlaybackRate(playbackSpeed)
  readerPlayer().setVolume(volume)
}
