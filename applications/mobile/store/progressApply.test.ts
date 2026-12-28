import { expect, test } from "vitest"

import { type ProgressionDocument } from "@storyteller/web/src/schemas/v3/progress"

import {
  type ReadiumClip,
  type ReadiumManifest,
} from "@/modules/readium/src/Readium.types"

import { type ProgressDocumentBook } from "./progressDocument"
import { progressDocumentToLocators } from "./progressApply"

const epubManifest: ReadiumManifest = {
  "@context": "https://readium.org/webpub-manifest/context.jsonld",
  metadata: { title: "Test", duration: 0 },
  links: [],
  readingOrder: [
    {
      href: "OPS/chapter one.xhtml",
      type: "application/xhtml+xml",
    },
  ],
}
const audioManifest: ReadiumManifest = {
  "@context": "https://readium.org/webpub-manifest/context.jsonld",
  metadata: { title: "Test", duration: 0 },
  links: [],
  readingOrder: [
    { href: "Audio/one.mp3", type: "audio/mpeg", duration: 100 },
    { href: "Audio/two.mp3", type: "audio/mpeg", duration: 200 },
  ],
}

const book: ProgressDocumentBook = {
  ebook: { manifest: epubManifest },
  audiobook: { manifest: audioManifest },
  readaloud: { epubManifest, audioManifest },
}

function document(
  references: string[],
  modified = "2026-12-28T00:00:00.000Z",
): ProgressionDocument {
  return {
    modified,
    device: {
      id: "urn:uuid:44444444-4444-4444-8444-444444444444",
      name: "Test",
    },
    progression: 0.25,
    references,
  }
}

test("applies a character offset and anchor using publication hrefs", () => {
  const result = progressDocumentToLocators(
    book,
    "ebook",
    document([
      "OPS/chapter%20one.xhtml#char=0",
      "OPS/chapter%20one.xhtml#sentence",
    ]),
  )

  expect(result?.locator).toEqual({
    href: "OPS/chapter one.xhtml",
    type: "application/xhtml+xml",
    locations: {
      charOffset: 0,
      fragments: ["sentence"],
      totalProgression: 0.25,
    },
  })
  expect(result?.readerLocator).toEqual(result?.locator)
  expect(result?.playback).toBeUndefined()
})

test("prefers char over a disagreeing anchor for the reader", () => {
  const result = progressDocumentToLocators(
    book,
    "readaloud",
    document([
      "OPS/chapter%20one.xhtml#char=42",
      "OPS/chapter%20one.xhtml#old-sentence",
      "Audio/one.mp3#t=12.5",
    ]),
  )

  expect(result?.locator.locations?.charOffset).toBe(42)
  expect(result?.locator.locations?.fragments).toEqual(["old-sentence"])
  expect(result?.playback?.clipLocator?.locations?.fragments).toEqual([
    "old-sentence",
  ])
  expect(result?.playback?.audio).toEqual({
    relativeUrl: "Audio/one.mp3",
    position: 12.5,
  })
})

test("falls back to an anchor when there is no character ref", () => {
  const result = progressDocumentToLocators(
    book,
    "ebook",
    document(["OPS/chapter%20one.xhtml#sentence"]),
  )

  expect(result?.locator).toMatchObject({
    href: "OPS/chapter one.xhtml",
    locations: { fragments: ["sentence"], totalProgression: 0.25 },
  })
  expect(result?.locator.locations?.charOffset).toBeUndefined()
})

test("applies an audiobook time as a locator and playback target", () => {
  const result = progressDocumentToLocators(
    book,
    "audiobook",
    document(["Audio/one.mp3#t=12.5"]),
  )

  expect(result?.locator).toEqual({
    href: "Audio/one.mp3",
    type: "audio/mpeg",
    locations: {
      fragments: ["t=12.5"],
      progression: 0.125,
      totalProgression: 0.25,
    },
  })
  expect(result?.readerLocator).toBeUndefined()
  expect(result?.playback?.audio).toEqual({
    relativeUrl: "Audio/one.mp3",
    position: 12.5,
  })
})

test("uses cached clips to apply an audio-only Readaloud position", () => {
  const clip: ReadiumClip = {
    relativeUrl: "Audio/one.mp3",
    fragmentId: "sentence",
    start: 10,
    end: 20,
    duration: 10,
    textResource: "OPS/chapter one.xhtml",
    locator: {
      href: "OPS/chapter one.xhtml",
      type: "application/xhtml+xml",
      locations: { fragments: ["sentence"] },
    },
  }
  const result = progressDocumentToLocators(
    book,
    "readaloud",
    document(["Audio/one.mp3#t=12.5"]),
    [clip],
  )

  expect(result?.locator.locations?.fragments).toEqual(["sentence"])
  expect(result?.readerLocator).toEqual(result?.locator)
  expect(result?.playback?.clipLocator?.locations?.fragments).toEqual([
    "sentence",
  ])
  expect(result?.playback?.audio?.position).toBe(12.5)
})

test("does not use a stale anchor for playback when char wins without audio", () => {
  const result = progressDocumentToLocators(
    book,
    "readaloud",
    document([
      "OPS/chapter%20one.xhtml#char=42",
      "OPS/chapter%20one.xhtml#old-sentence",
    ]),
  )

  expect(result?.locator.locations?.charOffset).toBe(42)
  expect(result?.playback).toBeUndefined()
})

test("keeps audio-only Readaloud out of the shared reader position", () => {
  const result = progressDocumentToLocators(
    book,
    "readaloud",
    document(["Audio/one.mp3#t=12.5"]),
  )

  expect(result?.locator.href).toBe("Audio/one.mp3")
  expect(result?.readerLocator).toBeUndefined()
  expect(result?.updatePosition).toBe(false)
  expect(result?.playback?.audio?.position).toBe(12.5)
})

test("ignores bare, unsupported, and unmatched references", () => {
  expect(
    progressDocumentToLocators(
      book,
      "ebook",
      document(["OPS/chapter%20one.xhtml"]),
    ),
  ).toBeNull()
  expect(
    progressDocumentToLocators(
      book,
      "ebook",
      document(["OPS/chapter%20one.xhtml#epubcfi(/4/2)"]),
    ),
  ).toBeNull()
  expect(
    progressDocumentToLocators(
      book,
      "ebook",
      document(["OPS/missing.xhtml#char=4"]),
    ),
  ).toBeNull()
})
