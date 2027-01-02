import { type FrameComms, type FrameManager } from "@readium/navigator"
import { type DecoratorRequest } from "@readium/navigator-html-injectables"
import {
  Link,
  Locator,
  LocatorLocations,
  type Publication,
  getTime,
} from "@readium/shared"

import {
  type GuideClip,
  type TocItem,
  collectAllFragments,
  getAudiobookLocator,
  getFragmentForClip,
  getGuideClips,
  getLocatorForFragment,
  getLocatorWithClosestPositionAsync,
  getResourceHrefFromApiUrl,
} from "@/reader/BookService"
import { withActiveFrame } from "@/reader/frameUtils"
import {
  getAudioToTextMap,
  getGuide,
  getPublication,
  getResource,
  getTextToAudioMap,
  getTocItems,
  registerGuide,
  registerResource,
} from "@/store/readerRegistry"
import {
  type ReadingPreferences,
  highlightTint,
  readReaderTokens,
} from "@/store/slices/preferencesSlice"
import { type ReadingMode } from "@/store/slices/readingSessionSlice"

const HIGHLIGHT_GROUP = "highlight"

const HIGHLIGHT_TEXT_GROUP = "highlight-text"

export function findSegmentForTime(
  segments: Array<{ startTime: number; endTime: number; textHref: string }>,
  currentTime: number,
) {
  // binary search for efficiency with large segment arrays
  let left = 0
  let right = segments.length - 1

  while (left <= right) {
    const mid = Math.floor((left + right) / 2)
    const segment = segments[mid]

    if (!segment) break

    if (currentTime >= segment.startTime && currentTime < segment.endTime) {
      return segment
    }

    if (currentTime < segment.startTime) {
      right = mid - 1
    } else {
      left = mid + 1
    }
  }

  // if no exact match, return the closest segment
  const firstSegment = segments[0]
  if (!firstSegment) return undefined

  return segments.reduce((closest, seg) => {
    const closestDist = Math.min(
      Math.abs(currentTime - closest.startTime),
      Math.abs(currentTime - closest.endTime),
    )
    const segDist = Math.min(
      Math.abs(currentTime - seg.startTime),
      Math.abs(currentTime - seg.endTime),
    )
    return segDist < closestDist ? seg : closest
  }, firstSegment)
}

export async function getGuideForTrack(
  publication: Publication,
  audioResource: string,
  currentTime: number,
) {
  const audioToTextMap = getAudioToTextMap()
  if (!audioToTextMap) return

  const audioInfo = audioToTextMap.get(audioResource)
  if (!audioInfo) return
  if (audioInfo.segments.length === 0) return

  const guide = getGuide()

  const segment = findSegmentForTime(audioInfo.segments, currentTime)
  const targetTextHref = segment?.textHref

  // check if current guide is good enough
  if (
    guide &&
    getGuideClips(guide).some((clip) => clip.audioResource === audioResource)
  ) {
    if (!targetTextHref) {
      return [guide]
    }

    // if we have a target text href, check if the guide matches it
    const guideMatchesTarget = getGuideClips(guide).some(
      (clip) =>
        clip.start >= segment.startTime &&
        clip.end <= segment.endTime &&
        new URL(clip.href, publication.baseURL).pathname ===
          new URL(targetTextHref, publication.baseURL).pathname,
    )

    if (guideMatchesTarget) {
      return [guide]
    }
  }

  // determine which text href to load
  // if we have a time, use the segment for that time; otherwise use the first segment
  const textHrefToLoad = targetTextHref ?? audioInfo.segments[0]?.textHref

  if (!textHrefToLoad) return []

  try {
    const link = publication.linkWithHref(textHrefToLoad)
    if (!link) return []

    const newGuide = await publication.guideForLink(link)
    if (!newGuide) return []

    registerGuide(newGuide)
    return [newGuide]
  } catch (error) {
    console.error("Failed to get guide:", error)
    return []
  }
}

export async function getGuidesForText(
  publication: Publication,
  textHref: string,
) {
  const textToAudioMap = getTextToAudioMap()
  if (!textToAudioMap) return

  const audio = textToAudioMap.get(textHref)
  if (!audio) return
  if (audio.clips.size === 0) return

  const guide = getGuide()
  // FIXME: dangerous, not checking for #
  if (
    guide?.guided?.some((g) =>
      g.children?.some(
        (c) =>
          new URL(c.textref ?? "non-existent", publication.baseURL).pathname ===
          new URL(textHref, publication.baseURL).pathname,
      ),
    )
  ) {
    return [guide]
  }

  const newGuide = await publication.guideForLink(new Link({ href: textHref }))

  if (!newGuide) {
    return
  }

  registerGuide(newGuide)

  return [newGuide]
}

export const clearHighlight = (activeFrame: FrameManager) => {
  if (!activeFrame.msg) return

  for (const group of [HIGHLIGHT_GROUP, HIGHLIGHT_TEXT_GROUP]) {
    activeFrame.msg.send("decorate", {
      group,
      action: "clear",
    })
  }
}

export const highlightFragment = (
  activeFrame: FrameManager & { msg: FrameComms },
  locator: Locator,
  preferences: ReadingPreferences,
  clear: boolean = true,
) => {
  if (clear) {
    clearHighlight(activeFrame)
  }

  const tokens = readReaderTokens()
  const style = preferences.highlightStyle

  // oxlint-disable-next-line typescript/no-unnecessary-type-assertion -- tsgolint treats the cast as unnecessary but it still narrows the type
  activeFrame.msg.send("decorate", {
    group: HIGHLIGHT_GROUP,
    action: "add",
    decoration: {
      id: "highlight",
      locator,
      style: {
        type: style,
        tint: highlightTint(tokens, style),
        enforceContrast: false,
      },
    },
  } as DecoratorRequest)

  if (style !== "textColor") {
    activeFrame.msg.send("decorate", {
      group: HIGHLIGHT_TEXT_GROUP,
      action: "add",
      decoration: {
        id: "highlight-text",
        locator,
        style: {
          type: "textColor",
          tint: tokens.text,
          enforceContrast: false,
        },
      },
    })
  }
}

export async function findNearestGuide(publication: Publication, link: Link) {
  const items = publication.readingOrder.items
  const index = items.findIndex((item) => item.href === link.href)
  if (index === -1) return null

  const candidates = [
    link,
    ...items.slice(index + 1),
    ...items.slice(0, index).reverse(),
  ]
  for (const candidate of candidates) {
    if (!candidate.alternates?.items.length) continue
    const guide = await publication.guideForLink(candidate).catch(() => null)
    if (guide?.guided?.length) return { link: candidate, guide }
  }
  return null
}

export const getHrefFromActiveFrame = (frame?: FrameManager) => {
  return withActiveFrame((activeFrame) => {
    const window = activeFrame.iframe.contentWindow

    const baseElement = window.document.querySelector<HTMLBaseElement>(
      "base[data-readium=true",
    )
    if (!baseElement) return null

    const url = baseElement.href

    const href = getResourceHrefFromApiUrl(url)

    return href
  }, frame)
}

function getNarratedHrefs(publication: Publication) {
  const textToAudioMap = getTextToAudioMap()
  return publication.readingOrder.items
    .map((item) => item.href)
    .filter((href) => textToAudioMap?.has(href))
}

export async function readText(publication: Publication, href: string) {
  try {
    return (await publication.get(new Link({ href })).readAsString()) ?? null
  } catch (error) {
    console.error("Failed to read the text", href, error)
    return null
  }
}

async function readCurrentText(publication: Publication, href: string) {
  const resource = getResource()
  if (resource?.href === href && resource.content) {
    return resource.content
  }

  const content = await readText(publication, href)
  registerResource({ href, content })
  return content ?? ""
}

export function locateClips(content: string, clips: GuideClip[]) {
  const clipsById = new Map<string, GuideClip>()
  for (const clip of clips.toReversed()) {
    clipsById.set(clip.fragment, clip)
    clipsById.set(clip.sentence, clip)
  }

  const offsets = new Map<string, number>()
  const narrated: { offset: number; clip: GuideClip }[] = []
  for (const { index, 1: id } of content.matchAll(/\sid=["']([^"']+)["']/g)) {
    if (!id || offsets.has(id)) {
      continue
    }

    offsets.set(id, index)
    const clip = clipsById.get(id)
    if (clip) {
      narrated.push({ offset: index, clip })
    }
  }

  return {
    offsetOf: (id: string) => offsets.get(id),
    firstClipFrom: (start: number) =>
      narrated.find(({ offset }) => offset >= start)?.clip ?? null,
  }
}

async function getClipsForText(publication: Publication, href: string) {
  const [guide] = (await getGuidesForText(publication, href)) ?? []
  return guide ? getGuideClips(guide).filter((clip) => clip.href === href) : []
}

export async function getClipForLocator(
  locator: Locator,
): Promise<GuideClip | null> {
  const publication = getPublication()
  if (!publication) {
    return null
  }

  const narratedHrefs = getNarratedHrefs(publication)

  if (!narratedHrefs.includes(locator.href)) {
    const hrefs = publication.readingOrder.items.map((item) => item.href)
    const index = hrefs.indexOf(locator.href)
    if (index === -1) {
      return null
    }

    const nextHref = hrefs
      .slice(index)
      .find((href) => narratedHrefs.includes(href))
    if (!nextHref) {
      return null
    }

    const [guide] = (await getGuidesForText(publication, nextHref)) ?? []
    return (guide && getGuideClips(guide)[0]) ?? null
  }

  const clips = await getClipsForText(publication, locator.href)
  const fragment = locator.locations.fragments?.[0]
  if (!fragment) {
    return locator.locations.progression ? null : (clips[0] ?? null)
  }

  const exact = clips.find(
    (clip) => clip.fragment === fragment || clip.sentence === fragment,
  )
  if (exact) {
    return exact
  }

  const { offsetOf, firstClipFrom } = locateClips(
    await readCurrentText(publication, locator.href),
    clips,
  )
  const offset = offsetOf(fragment)
  return offset === undefined ? (clips[0] ?? null) : firstClipFrom(offset)
}

export async function getClipNearLocator(
  locator: Locator,
): Promise<GuideClip | null> {
  const clip = await getClipForLocator(locator)
  const publication = getPublication()
  if (clip || !publication) {
    return clip
  }

  const clips = await getClipsForText(publication, locator.href)
  const content = await readCurrentText(publication, locator.href)
  const start = content.length * (locator.locations.progression ?? 0)
  return (
    locateClips(content, clips).firstClipFrom(start) ?? clips.at(-1) ?? null
  )
}

export async function handleFragmentSkip(
  direction: "next" | "previous",
  currentLocator: Locator | null,
  requestTextNavigation: (locator: Locator) => void,
) {
  const publication = getPublication()
  if (!publication || !currentLocator) {
    return
  }

  const clip = await getClipForLocator(currentLocator)
  if (!clip) {
    return
  }

  const [guide] = (await getGuidesForText(publication, clip.href)) ?? []
  if (!guide) {
    return
  }

  const fragments = collectAllFragments(guide)
  const index = fragments.findIndex(
    ({ fragment }) => fragment === clip.sentence,
  )
  const step = direction === "next" ? 1 : -1
  const isAhead = direction === "next" && clip.href !== currentLocator.href
  let target = fragments[isAhead ? index : index + step]

  if (!target) {
    const narratedHrefs = getNarratedHrefs(publication)
    const href = narratedHrefs[narratedHrefs.indexOf(clip.href) + step]
    if (!href) {
      return
    }

    const [neighbour] = (await getGuidesForText(publication, href)) ?? []
    target =
      neighbour &&
      collectAllFragments(neighbour).at(direction === "next" ? 0 : -1)
  }

  if (!target) {
    return
  }

  const locator = await getLocatorForFragment(target.href, target.fragment)
  if (!locator) {
    console.error("No locator found")
    return
  }

  requestTextNavigation(locator)
}

// navigate to next/previous reading order item (chapter)
export function handleChapterSkip(
  direction: "next" | "previous",
  currentTocItem: TocItem | null,
  requestTextNavigation: (locator: Locator) => void,
) {
  const publication = getPublication()

  if (!publication || !currentTocItem) return

  // get next toc item
  const tocItems = getTocItems()
  if (!tocItems) return

  const currentTocItemIndex = tocItems.findIndex(
    (item) => item.id === currentTocItem.id,
  )
  if (currentTocItemIndex === -1) return

  const offset = direction === "next" ? 1 : -1
  const nextTocItemIndex = currentTocItemIndex + offset

  const nextTocItem = tocItems[nextTocItemIndex]

  if (!nextTocItem || !nextTocItem.locator) return

  requestTextNavigation(nextTocItem.locator)
}

export async function resolveHrefLocator(
  href: string,
  mode: ReadingMode,
  positions: Locator[],
): Promise<Locator | null> {
  const publication = getPublication()
  if (!publication) return null

  const hashIndex = href.indexOf("#")
  const normalize = (value: string) =>
    decodeURIComponent(value).replace(/^\/+/, "")
  const path = normalize(hashIndex === -1 ? href : href.slice(0, hashIndex))
  const fragment =
    hashIndex === -1 ? null : decodeURIComponent(href.slice(hashIndex + 1))

  const candidates = [
    ...publication.readingOrder.items,
    ...(publication.resources?.items ?? []),
  ].map((link) => ({ link, path: normalize(link.href.split("#")[0] ?? "") }))
  const { link } =
    candidates.find((candidate) => candidate.path === path) ??
    candidates.find(
      (candidate) =>
        candidate.path.endsWith(`/${path}`) ||
        path.endsWith(`/${candidate.path}`),
    ) ??
    {}
  if (!link) {
    return null
  }

  if (!link.type?.startsWith("audio/")) {
    return getLocatorWithClosestPositionAsync(
      new Locator({
        href: link.href,
        type: link.type ?? "application/xhtml+xml",
        locations: new LocatorLocations({
          fragments: fragment ? [fragment] : [],
        }),
      }),
      positions,
    )
  }

  const time =
    getTime(new LocatorLocations({ fragments: fragment ? [fragment] : [] })) ??
    0

  if (mode === "audiobook") {
    const tracks = publication.readingOrder.items
      .filter((item) => item.type?.startsWith("audio/"))
      .map((item) => ({
        duration: item.duration ?? 0,
        type: item.type ?? "",
        url: item.href,
      }))
    return getAudiobookLocator(
      time,
      tracks.findIndex((track) => track.url === link.href),
      tracks,
    )
  }

  const [guide] = (await getGuideForTrack(publication, link.href, time)) ?? []
  if (!guide) return null

  const textFragment = await getFragmentForClip(guide, link.href, time)
  return textFragment?.locator ?? null
}
