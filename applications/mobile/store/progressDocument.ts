import { type ProgressionDocument } from "@storyteller/web/src/schemas/v3/progress"

import { type ProgressionRecord } from "@/database/progressions"
import {
  type ReadiumClip,
  type ReadiumLink,
  type ReadiumLocator,
  type ReadiumManifest,
  type StorytellerTrack,
} from "@/modules/readium/src/Readium.types"

import { normalizeResourceHref } from "./locatorFormat"

export type ProgressDocumentBook = {
  title?: string
  ebook?: { manifest?: ReadiumManifest | null } | null
  audiobook?: { manifest?: ReadiumManifest | null } | null
  readaloud?: {
    epubManifest?: ReadiumManifest | null
    audioManifest?: ReadiumManifest | null
  } | null
}

export type ProgressDocumentContext = {
  readerOpen?: boolean
  playing?: boolean
  readerLocator?: ReadiumLocator | null
  clip?: ReadiumClip | null
  clips?: ReadiumClip[] | null
  positions?: ReadiumLocator[] | null
  playback?: {
    track: StorytellerTrack
    position: number
  } | null
}

export type ProgressDocumentRecord = Pick<
  ProgressionRecord,
  "format" | "locator" | "modified"
>

type AudioPosition = {
  href: string
  time: number
}

function fraction(value: unknown): number | null {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
    ? value
    : null
}

function time(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null
}

function charOffset(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : null
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function withoutFragment(href: string): string {
  const index = href.search(/#|%23/i)
  return index === -1 ? href : href.slice(0, index)
}

function publicationHref(href: string): string {
  const resource = withoutFragment(href)
  try {
    return new URL(resource, "epub:///").pathname.replace(/^\//, "")
  } catch {
    return resource
  }
}

function resourceKey(href: string): string {
  const resource = withoutFragment(href)
  try {
    const url = new URL(resource, "epub:///")
    if (
      url.protocol === "file:" ||
      url.protocol === "epub:" ||
      url.protocol === "publication:"
    ) {
      return normalizeResourceHref(url.pathname)
    }
  } catch {
    return normalizeResourceHref(resource)
  }
  return normalizeResourceHref(resource)
}

function nativeResourcePath(href: string): string | null {
  try {
    const url = new URL(href)
    if (
      url.protocol !== "file:" &&
      url.protocol !== "epub:" &&
      url.protocol !== "publication:"
    ) {
      return null
    }
    return normalizeResourceHref(url.pathname)
  } catch {
    return null
  }
}

function manifestLinks(
  manifests: (ReadiumManifest | null | undefined)[],
): ReadiumLink[] {
  return manifests.flatMap((manifest) => [
    ...(manifest?.readingOrder ?? []),
    ...(manifest?.resources ?? []),
  ])
}

function canonicalHref(
  href: string | null | undefined,
  manifests: (ReadiumManifest | null | undefined)[],
): string | null {
  if (!href) return null
  const target = resourceKey(href)
  if (!target) return null

  const links = manifestLinks(manifests)
  const exact = links.find((link) => resourceKey(link.href) === target)
  if (exact) return publicationHref(exact.href)

  const nativePath = nativeResourcePath(href)
  if (!nativePath) return null
  const matches = links.filter((link) => {
    const key = resourceKey(link.href)
    return nativePath === key || nativePath.endsWith(`/${key}`)
  })
  const first = matches[0]
  if (!first) return null
  const keys = new Set(matches.map((link) => resourceKey(link.href)))
  return keys.size === 1 ? publicationHref(first.href) : null
}

function cleanAnchor(anchor: string | null | undefined): string | null {
  if (!anchor) return null
  const value = anchor.replace(/^#/, "")
  if (
    !value ||
    value.includes("=") ||
    /^(?:epubcfi|xpointer|crengine)\(/.test(value)
  ) {
    return null
  }
  return value
}

function locatorAnchor(locator: ReadiumLocator): string | null {
  for (const fragment of locator.locations?.fragments ?? []) {
    const anchor = cleanAnchor(fragment)
    if (anchor) return anchor
  }
  return null
}

function clipAnchor(clip: ReadiumClip): string | null {
  return cleanAnchor(clip.fragmentId)
}

function sameResource(a: string, b: string): boolean {
  const aKey = resourceKey(a)
  const bKey = resourceKey(b)
  if (aKey === bKey) return true
  const aNative = nativeResourcePath(a)
  const bNative = nativeResourcePath(b)
  if (!aNative && !bNative) return false
  const aPath = aNative ?? aKey
  const bPath = bNative ?? bKey
  return (
    aPath === bKey ||
    bPath === aKey ||
    aPath.endsWith(`/${bKey}`) ||
    bPath.endsWith(`/${aKey}`)
  )
}

function sameClip(a: ReadiumClip, b: ReadiumClip): boolean {
  const sameAnchor =
    a.fragmentId === b.fragmentId ||
    (clipAnchor(a) !== null && clipAnchor(a) === clipAnchor(b))
  return sameAnchor && sameResource(a.relativeUrl, b.relativeUrl)
}

function resolveClip(
  context: ProgressDocumentContext,
  locator: ReadiumLocator,
): ReadiumClip | null {
  const explicit = context.clip
  if (explicit) {
    const match = (context.clips ?? []).find((clip) => sameClip(clip, explicit))
    if (!match) return explicit
    const textResource = explicit.textResource ?? match.textResource
    return {
      ...match,
      relativeUrl: explicit.relativeUrl,
      fragmentId: explicit.fragmentId,
      start: explicit.start,
      end: explicit.end,
      duration: explicit.duration,
      locator: explicit.locator ?? match.locator,
      ...(textResource === undefined ? {} : { textResource }),
    }
  }

  return (
    (context.clips ?? []).find((clip) => {
      const anchor = locatorAnchor(locator)
      if (!anchor || clipAnchor(clip) !== anchor) return false
      return [clip.textResource, clip.locator?.href].some(
        (candidate) =>
          candidate !== undefined && sameResource(candidate, locator.href),
      )
    }) ?? null
  )
}

function clipBelongsToLocator(
  clip: ReadiumClip,
  locator: ReadiumLocator,
  manifest: ReadiumManifest | null | undefined,
): boolean {
  const clipHref = clipTextHref(clip, null, manifest)
  const locatorHref = canonicalHref(locator.href, [manifest])
  if (clipHref && locatorHref && clipHref !== locatorHref) return false
  return !!clipHref || (!clip.textResource && !clip.locator?.href)
}

function clipTextHref(
  clip: ReadiumClip,
  fallback: ReadiumLocator | null,
  manifest: ReadiumManifest | null | undefined,
): string | null {
  for (const href of [clip.textResource, clip.locator?.href]) {
    const canonical = canonicalHref(href, [manifest])
    if (canonical) return canonical
  }
  if (clip.textResource || clip.locator?.href) return null
  return canonicalHref(fallback?.href, [manifest])
}

function audioTimeFromFragment(locator: ReadiumLocator): number | null {
  for (const fragment of locator.locations?.fragments ?? []) {
    if (!fragment.startsWith("t=")) continue
    const value = fragment.slice(2).split(",")[0]
    if (!value) continue
    const parsed = time(Number(value))
    if (parsed !== null) return parsed
  }

  const match = locator.href.match(/(?:#|%23)t=([^&]+)/i)
  const value = match?.[1]?.split(",")[0]
  return value ? time(Number(value)) : null
}

function duration(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null
}

function audioTimeFromProgression(
  locator: ReadiumLocator,
  manifest: ReadiumManifest | null | undefined,
  href: string,
): number | null {
  const readingOrder = manifest?.readingOrder ?? []
  const index = readingOrder.findIndex(
    (link) => resourceKey(link.href) === resourceKey(href),
  )
  if (index === -1) return null

  const within = fraction(locator.locations?.progression)
  const currentDuration = duration(readingOrder[index]?.duration)
  if (within !== null && currentDuration !== null) {
    return within * currentDuration
  }

  const totalProgression = fraction(locator.locations?.totalProgression)
  if (totalProgression === null) return null
  const durations = readingOrder.map((link) => duration(link.duration))
  if (durations.some((value) => value === null)) return null
  const totalDuration = durations.reduce<number>(
    (sum, value) => sum + (value ?? 0),
    0,
  )
  if (totalDuration <= 0) return null

  const elapsed = totalProgression * totalDuration
  let trackStart = 0
  for (let trackIndex = 0; trackIndex < readingOrder.length; trackIndex++) {
    const currentDuration = durations[trackIndex] ?? 0
    const trackEnd = trackStart + currentDuration
    const isFinalEnd =
      elapsed === totalDuration && trackIndex === readingOrder.length - 1
    if (elapsed < trackEnd || isFinalEnd) {
      if (trackIndex !== index) return null
      return Math.min(Math.max(elapsed - trackStart, 0), currentDuration)
    }
    trackStart = trackEnd
  }
  return null
}

function audioTime(
  locator: ReadiumLocator,
  manifest: ReadiumManifest | null | undefined,
  href: string,
): number | null {
  return (
    audioTimeFromFragment(locator) ??
    audioTimeFromProgression(locator, manifest, href)
  )
}

function locatorAudioPosition(
  locator: ReadiumLocator,
  manifests: (ReadiumManifest | null | undefined)[],
  manifest: ReadiumManifest | null | undefined,
): AudioPosition | null {
  const href = canonicalHref(locator.href, manifests)
  if (!href) return null
  const position = audioTime(locator, manifest, href)
  return position === null ? null : { href, time: position }
}

function playbackPosition(
  context: ProgressDocumentContext,
  manifests: (ReadiumManifest | null | undefined)[],
  locator?: ReadiumLocator,
): AudioPosition | null {
  const playback = context.playback
  const position = time(playback?.position)
  if (!playback || position === null) return null
  const href = canonicalHref(playback.track.relativeUri, manifests)
  if (!href) return null
  if (locator) {
    const locatorHref = canonicalHref(locator.href, manifests)
    if (locatorHref && locatorHref !== href) return null
  }
  return { href, time: position }
}

function clipAudioPosition(
  clip: ReadiumClip | null,
  manifests: (ReadiumManifest | null | undefined)[],
): AudioPosition | null {
  if (!clip) return null
  const href = canonicalHref(clip.relativeUrl, manifests)
  const start = time(clip.start)
  return href && start !== null ? { href, time: start } : null
}

function audioPositionForClip(
  clip: ReadiumClip | null,
  context: ProgressDocumentContext,
  manifests: (ReadiumManifest | null | undefined)[],
): AudioPosition | null {
  const fromClip = clipAudioPosition(clip, manifests)
  if (fromClip) return fromClip
  const fromPlayback = playbackPosition(context, manifests)
  if (!fromPlayback) return null
  if (clip) {
    const clipHref = canonicalHref(clip.relativeUrl, manifests)
    if (clipHref && clipHref !== fromPlayback.href) return null
  }
  return fromPlayback
}

function audioReference(position: AudioPosition | null): string | null {
  return position ? `${position.href}#t=${position.time}` : null
}

function textReference(
  href: string,
  anchor: string | null,
  offset: number | null,
): string | null {
  if (offset !== null) return `${href}#char=${offset}`
  return anchor ? `${href}#${anchor}` : null
}

function uniqueReferences(references: (string | null | undefined)[]): string[] {
  return [
    ...new Set(
      references.filter((reference): reference is string => !!reference),
    ),
  ]
}

function ebookReferences(
  locator: ReadiumLocator,
  manifest: ReadiumManifest | null | undefined,
): string[] {
  const href = canonicalHref(locator.href, [manifest])
  if (!href) return []
  const reference = textReference(
    href,
    locatorAnchor(locator),
    charOffset(locator.locations?.charOffset),
  )
  return reference ? [reference] : []
}

function readaloudReferences(
  record: ProgressDocumentRecord,
  book: ProgressDocumentBook,
  context: ProgressDocumentContext,
  readerLocator: ReadiumLocator,
  clip: ReadiumClip | null,
): string[] {
  const epubManifest = book.readaloud?.epubManifest
  const audioManifests = [
    book.readaloud?.audioManifest,
    book.readaloud?.epubManifest,
  ]
  const useReader = context.readerOpen === true
  const references: (string | null)[] = []

  if (useReader) {
    const href = canonicalHref(readerLocator.href, [epubManifest])
    const offset = charOffset(readerLocator.locations?.charOffset)
    const anchor = locatorAnchor(readerLocator)
    if (href) {
      references.push(textReference(href, anchor, offset))
    }

    const hasReaderReference = references.some((reference) => reference)
    if (
      clip &&
      (!hasReaderReference ||
        clipBelongsToLocator(clip, readerLocator, epubManifest))
    ) {
      const clipHref = clipTextHref(clip, readerLocator, epubManifest)
      const sentenceAnchor = clipAnchor(clip)
      if (clipHref && sentenceAnchor && (!href || clipHref === href)) {
        references.push(textReference(clipHref, sentenceAnchor, null))
      }
      references.push(audioReference(clipAudioPosition(clip, audioManifests)))
    }
    return uniqueReferences(references)
  }

  const clipHref = clip
    ? clipTextHref(clip, record.locator, epubManifest)
    : null
  const anchor = clip ? clipAnchor(clip) : locatorAnchor(record.locator)
  if (clipHref && anchor) {
    references.push(textReference(clipHref, anchor, null))
  } else if (!clip) {
    const href = canonicalHref(record.locator.href, [epubManifest])
    const legacyAnchor = locatorAnchor(record.locator)
    if (href && legacyAnchor) {
      references.push(textReference(href, legacyAnchor, null))
    }
  }
  const audioPosition =
    audioPositionForClip(clip, context, audioManifests) ??
    locatorAudioPosition(
      record.locator,
      audioManifests,
      book.readaloud?.audioManifest,
    )
  references.push(audioReference(audioPosition))
  return uniqueReferences(references)
}

function deriveTextProgression(
  locator: ReadiumLocator,
  positions: ReadiumLocator[] | null | undefined,
  manifest: ReadiumManifest | null | undefined,
): number | null {
  const direct = fraction(locator.locations?.totalProgression)
  if (direct !== null) return direct
  if (!positions?.length) return null

  const href = resourceKey(locator.href)
  const sameResource = positions.filter(
    (position) => resourceKey(position.href) === href,
  )
  const anchor = locatorAnchor(locator)
  if (anchor) {
    const exact = sameResource.find(
      (position) =>
        locatorAnchor(position) === anchor &&
        fraction(position.locations?.totalProgression) !== null,
    )
    const exactProgression = fraction(exact?.locations?.totalProgression)
    if (exactProgression !== null) return exactProgression
  }

  const within = fraction(locator.locations?.progression)
  const candidates = sameResource
    .map((position, index) => ({
      index,
      within: fraction(position.locations?.progression),
      total: fraction(position.locations?.totalProgression),
    }))
    .filter(
      (
        position,
      ): position is {
        index: number
        within: number
        total: number
      } => position.within !== null && position.total !== null,
    )
    .toSorted((a, b) => a.within - b.within || a.index - b.index)

  if (within !== null && candidates.length) {
    const exact = candidates.find((position) => position.within === within)
    if (exact) return exact.total
    const before = candidates
      .filter((position) => position.within <= within)
      .pop()
    const after = candidates.find((position) => position.within >= within)
    if (before && after && after.within !== before.within) {
      const proportion =
        (within - before.within) / (after.within - before.within)
      return clamp(before.total + proportion * (after.total - before.total))
    }
    if (before) return before.total
    if (after) return after.total
  }

  const readingOrder = manifest?.readingOrder ?? []
  const chapterIndex = readingOrder.findIndex(
    (link) => resourceKey(link.href) === href,
  )
  if (chapterIndex !== -1 && within !== null) {
    const start = sameResource.find(
      (position) => fraction(position.locations?.totalProgression) !== null,
    )
    const startProgression = fraction(start?.locations?.totalProgression)
    if (startProgression !== null) {
      const nextHref = readingOrder[chapterIndex + 1]?.href
      const next = nextHref
        ? positions.find(
            (position) =>
              resourceKey(position.href) === resourceKey(nextHref) &&
              fraction(position.locations?.totalProgression) !== null,
          )
        : undefined
      const endProgression = fraction(next?.locations?.totalProgression) ?? 1
      return clamp(
        startProgression + within * (endProgression - startProgression),
      )
    }
  }

  const totals = sameResource
    .map((position) => fraction(position.locations?.totalProgression))
    .filter((value): value is number => value !== null)
  return totals[0] ?? null
}

function audiobookProgression(
  locator: ReadiumLocator,
  manifest: ReadiumManifest | null | undefined,
  href: string,
  position: number | null,
): number | null {
  const direct = fraction(locator.locations?.totalProgression)
  const readingOrder = manifest?.readingOrder ?? []
  const index = readingOrder.findIndex(
    (link) => resourceKey(link.href) === resourceKey(href),
  )
  if (index === -1) return direct

  const durations = readingOrder.map((link) => duration(link.duration))
  if (durations.some((value) => value === null)) return direct
  const totalDuration = durations.reduce<number>(
    (sum, value) => sum + (value ?? 0),
    0,
  )
  if (totalDuration <= 0) return direct

  let elapsed = position
  if (elapsed === null) {
    const within = fraction(locator.locations?.progression)
    const currentDuration = durations[index]
    if (within !== null && currentDuration != null) {
      elapsed = within * currentDuration
    }
  }
  if (elapsed === null) return direct

  const currentDuration = durations[index] ?? 0
  const before = durations
    .slice(0, index)
    .reduce<number>((sum, value) => sum + (value ?? 0), 0)
  return clamp((before + Math.min(elapsed, currentDuration)) / totalDuration)
}

export function buildProgressDocument(
  record: ProgressDocumentRecord,
  book: ProgressDocumentBook,
  device: ProgressionDocument["device"],
  context: ProgressDocumentContext = {},
): ProgressionDocument | null {
  const locator = record.locator
  const readerLocator = context.readerLocator ?? locator
  let progression: number | null = null
  let references: string[] = []

  if (record.format === "ebook") {
    const manifest = book.ebook?.manifest
    references = ebookReferences(locator, manifest)
    progression = deriveTextProgression(locator, context.positions, manifest)
  } else if (record.format === "audiobook") {
    const manifest = book.audiobook?.manifest
    const manifests = [manifest]
    const href = canonicalHref(locator.href, manifests)
    const playback = playbackPosition(context, manifests, locator)
    const positionHref =
      href ??
      (playback && audioTimeFromFragment(locator) === null
        ? playback.href
        : null)
    let position: number | null = null
    if (positionHref) {
      position =
        audioTime(locator, manifest, positionHref) ??
        (playback?.href === positionHref ? playback.time : null)
      if (position !== null) {
        const reference = audioReference({ href: positionHref, time: position })
        if (reference) references = [reference]
      }
    }
    progression = positionHref
      ? audiobookProgression(locator, manifest, positionHref, position)
      : null
  } else {
    const clip = resolveClip(context, locator)
    references = readaloudReferences(record, book, context, readerLocator, clip)
    const progressionLocator = context.readerOpen ? readerLocator : locator
    progression = deriveTextProgression(
      progressionLocator,
      context.positions,
      book.readaloud?.epubManifest,
    )
  }

  if (progression === null || references.length === 0) return null
  return {
    ...(book.title === undefined ? {} : { title: book.title }),
    modified: record.modified,
    device,
    progression,
    references,
  }
}
