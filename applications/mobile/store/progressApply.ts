import { type ProgressionDocument } from "@storyteller/web/src/schemas/v3/progress"

import { type ProgressFormat } from "@/database/schema"
import {
  type ReadiumClip,
  type ReadiumLink,
  type ReadiumLocator,
  type ReadiumLocation,
  type ReadiumManifest,
} from "@/modules/readium/src/Readium.types"
import { type ProgressPlayback } from "@/store/actions"

import { type ProgressDocumentBook } from "./progressDocument"
import { normalizeResourceHref } from "./locatorFormat"

export type AppliedProgress = {
  locator: ReadiumLocator
  readerLocator?: ReadiumLocator
  playback?: ProgressPlayback
  updatePosition?: boolean
}

type ParsedReference = {
  href: string
  charOffset: number | null
  time: number | null
  anchor: string | null
}

function parseTime(value: string): number | null {
  const start = value.split(",")[0]?.replace(/^npt:/, "") ?? ""
  const parts = start.split(":")
  if (
    parts.length > 3 ||
    parts.some((part) => !/^(?:\d+(?:\.\d*)?)$/.test(part))
  ) {
    return null
  }
  if (
    (parts.length === 2 && Number(parts[1]) >= 60) ||
    (parts.length === 3 && (Number(parts[1]) >= 60 || Number(parts[2]) >= 60))
  ) {
    return null
  }

  const seconds = parts.reduce<number>(
    (total, part) => total * 60 + Number(part),
    0,
  )
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null
}

function decodeAnchor(value: string): string | null {
  try {
    return decodeURIComponent(value)
  } catch {
    return null
  }
}

function parseReference(reference: string): ParsedReference | null {
  const match = /^(.*?)(?:#|%23)(.*)$/i.exec(reference)
  if (!match) return null

  const href = match[1] ?? ""
  const fragment = (match[2] ?? "").split(":~:")[0] ?? ""
  let charOffset: number | null = null
  let time: number | null = null
  let anchor: string | null = null

  const char = /^char=(\d+)(?:,\d+)?$/.exec(fragment)
  if (char) {
    const value = Number(char[1])
    charOffset = Number.isSafeInteger(value) ? value : null
  } else if (fragment.startsWith("t=")) {
    time = parseTime(fragment.slice(2))
  } else if (
    fragment &&
    !fragment.includes("=") &&
    !/^(?:epubcfi|xpointer|crengine)\(/.test(fragment) &&
    !fragment.startsWith("text=")
  ) {
    anchor = decodeAnchor(fragment)
  }

  return { href, charOffset, time, anchor }
}

function withoutFragment(href: string): string {
  const index = href.search(/#|%23/i)
  return index === -1 ? href : href.slice(0, index)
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

function resourcesMatch(a: string, b: string): boolean {
  const aKey = resourceKey(a)
  const bKey = resourceKey(b)
  if (!aKey || !bKey) return false
  return aKey === bKey || aKey.endsWith(`/${bKey}`) || bKey.endsWith(`/${aKey}`)
}

function manifestLinks(
  manifests: (ReadiumManifest | null | undefined)[],
): ReadiumLink[] {
  return manifests.flatMap((manifest) => [
    ...(manifest?.readingOrder ?? []),
    ...(manifest?.resources ?? []),
  ])
}

function findLink(
  href: string,
  manifests: (ReadiumManifest | null | undefined)[],
): ReadiumLink | null {
  const links = manifestLinks(manifests)
  const targetKey = resourceKey(href)
  const exact = links.find((link) => resourceKey(link.href) === targetKey)
  if (exact) return exact

  const matches = links.filter((link) => resourcesMatch(link.href, href))
  if (!matches.length) return null
  const keys = new Set(matches.map((link) => resourceKey(link.href)))
  return keys.size === 1 ? matches[0]! : null
}

function textLocator(
  link: ReadiumLink,
  progression: number,
  charOffset?: number,
  anchor?: string,
): ReadiumLocator {
  const locations: ReadiumLocation = { totalProgression: progression }
  if (charOffset !== undefined) locations.charOffset = charOffset
  if (anchor) locations.fragments = [anchor]
  return {
    href: link.href,
    type: link.type ?? "application/xhtml+xml",
    ...(link.title === undefined ? {} : { title: link.title }),
    locations,
  }
}

function audioLocator(
  link: ReadiumLink,
  time: number,
  progression: number,
): ReadiumLocator {
  const duration = link.duration
  const within =
    duration !== undefined && duration > 0
      ? Math.min(1, Math.max(0, time / duration))
      : undefined
  return {
    href: link.href,
    type: link.type ?? "audio/mpeg",
    locations: {
      fragments: [`t=${time}`],
      ...(within === undefined ? {} : { progression: within }),
      totalProgression: progression,
    },
  }
}

function textManifest(
  book: ProgressDocumentBook,
  format: "ebook" | "readaloud",
): ReadiumManifest | null | undefined {
  return format === "ebook"
    ? book.ebook?.manifest
    : book.readaloud?.epubManifest
}

function audioManifests(
  book: ProgressDocumentBook,
  format: ProgressFormat,
): (ReadiumManifest | null | undefined)[] {
  if (format === "audiobook") return [book.audiobook?.manifest]
  return [book.readaloud?.audioManifest, book.readaloud?.epubManifest]
}

function findTextLocator(
  book: ProgressDocumentBook,
  format: "ebook" | "readaloud",
  document: ProgressionDocument,
  references: ParsedReference[],
): ReadiumLocator | null {
  const manifest = textManifest(book, format)
  const charReference = references.find(
    (reference) => reference.charOffset !== null,
  )
  const anchorReference = references.find(
    (reference) => reference.anchor !== null,
  )
  const charLink = charReference
    ? findLink(charReference.href, [manifest])
    : null
  const anchorLink = anchorReference
    ? findLink(anchorReference.href, [manifest])
    : null

  if (charReference && charLink && charReference.charOffset !== null) {
    const includeAnchor =
      anchorReference?.anchor &&
      anchorLink &&
      resourcesMatch(charLink.href, anchorLink.href)
        ? anchorReference.anchor
        : undefined
    return textLocator(
      charLink,
      document.progression,
      charReference.charOffset,
      includeAnchor,
    )
  }

  if (anchorReference?.anchor && anchorLink) {
    return textLocator(
      anchorLink,
      document.progression,
      undefined,
      anchorReference.anchor,
    )
  }
  return null
}

function anchorClipLocator(
  book: ProgressDocumentBook,
  references: ParsedReference[],
  progression: number,
): ReadiumLocator | null {
  const anchorReference = references.find(
    (reference) => reference.anchor !== null,
  )
  if (!anchorReference?.anchor) return null
  const link = findLink(anchorReference.href, [book.readaloud?.epubManifest])
  return link
    ? textLocator(link, progression, undefined, anchorReference.anchor)
    : null
}

function clipTextLocator(
  clip: ReadiumClip,
  book: ProgressDocumentBook,
  progression: number,
): ReadiumLocator | null {
  const href = clip.textResource ?? clip.locator?.href
  if (!href) return null
  const link = findLink(href, [book.readaloud?.epubManifest])
  if (!link) return null

  const fragment = clip.fragmentId.replace(/^#/, "")
  const anchor =
    fragment &&
    !fragment.includes("=") &&
    !/^(?:epubcfi|xpointer|crengine)\(/.test(fragment)
      ? decodeAnchor(fragment)
      : null
  return anchor ? textLocator(link, progression, undefined, anchor) : null
}

function clipForAudio(
  clips: ReadiumClip[] | null,
  audio: { href: string; time: number },
): ReadiumClip | null {
  return (
    clips?.find(
      (clip) =>
        resourcesMatch(clip.relativeUrl, audio.href) &&
        audio.time >= clip.start &&
        audio.time <= clip.end,
    ) ?? null
  )
}

function findAudioReference(
  book: ProgressDocumentBook,
  format: ProgressFormat,
  references: ParsedReference[],
): { link: ReadiumLink; time: number } | null {
  for (const reference of references) {
    if (reference.time === null) continue
    const link = findLink(reference.href, audioManifests(book, format))
    if (link) return { link, time: reference.time }
  }
  return null
}

export function progressDocumentToLocators(
  book: ProgressDocumentBook,
  format: ProgressFormat,
  document: ProgressionDocument,
  clips: ReadiumClip[] | null = null,
): AppliedProgress | null {
  const references = document.references
    .map(parseReference)
    .filter((reference): reference is ParsedReference => reference !== null)

  if (format === "audiobook") {
    const audio = findAudioReference(book, format, references)
    if (!audio) return null
    const locator = audioLocator(audio.link, audio.time, document.progression)
    return {
      locator,
      playback: {
        audio: { relativeUrl: audio.link.href, position: audio.time },
      },
    }
  }

  const locator = findTextLocator(book, format, document, references)
  if (format === "ebook") {
    return locator ? { locator, readerLocator: locator } : null
  }

  const audio = findAudioReference(book, format, references)
  const charWins = locator?.locations?.charOffset !== undefined
  let clipLocator =
    charWins && !audio
      ? null
      : anchorClipLocator(book, references, document.progression)
  if (!clipLocator && audio) {
    const clip = clipForAudio(clips, {
      href: audio.link.href,
      time: audio.time,
    })
    clipLocator = clip
      ? clipTextLocator(clip, book, document.progression)
      : null
  }

  let appliedLocator = locator ?? clipLocator
  let readerLocator: ReadiumLocator | null | undefined = locator ?? clipLocator
  if (!appliedLocator && audio) {
    appliedLocator = audioLocator(audio.link, audio.time, document.progression)
    readerLocator = undefined
  }
  if (!appliedLocator) return null

  const playback: ProgressPlayback = {
    ...(audio
      ? {
          audio: {
            relativeUrl: audio.link.href,
            position: audio.time,
          },
        }
      : {}),
    ...(clipLocator ? { clipLocator } : {}),
  }
  return {
    locator: appliedLocator,
    ...(readerLocator ? { readerLocator } : {}),
    ...(audio || clipLocator ? { playback } : {}),
    ...(readerLocator ? {} : { updatePosition: false }),
  }
}
