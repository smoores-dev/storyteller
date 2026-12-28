import { expect, test } from "vitest"

import {
  type ReadiumClip,
  type ReadiumLocator,
  type ReadiumManifest,
  type StorytellerTrack,
} from "@/modules/readium/src/Readium.types"

import {
  buildProgressDocument,
  type ProgressDocumentBook,
  type ProgressDocumentRecord,
} from "./progressDocument"

const device = {
  id: "urn:uuid:44444444-4444-4444-8444-444444444444",
  name: "Test Phone",
}
const modified = "2026-12-27T00:00:00.000Z"

function manifest(hrefs: string[], durations: number[] = []): ReadiumManifest {
  return {
    readingOrder: hrefs.map((href, index) => ({
      href,
      type: "application/xhtml+xml",
      ...(durations[index] === undefined ? {} : { duration: durations[index] }),
    })),
    resources: [],
  } as unknown as ReadiumManifest
}

function locator(
  href: string,
  locations: ReadiumLocator["locations"] = {},
): ReadiumLocator {
  return { href, type: "application/xhtml+xml", locations }
}

function record(
  format: ProgressDocumentRecord["format"],
  value: ReadiumLocator,
): ProgressDocumentRecord {
  return { format, locator: value, modified }
}

function clip(overrides: Partial<ReadiumClip> = {}): ReadiumClip {
  return {
    relativeUrl: "OPS/audio/one%20file.mp3",
    fragmentId: "sentence-1",
    start: 12.5,
    end: 14,
    duration: 1.5,
    textResource: "OPS/chapter.xhtml",
    locator: locator("OPS/chapter.xhtml", {
      fragments: ["sentence-1"],
      totalProgression: 0.4,
    }),
    ...overrides,
  }
}

function track(relativeUri: string): StorytellerTrack {
  return {
    uri: `file:///books/${relativeUri}`,
    bookUuid: "book",
    duration: 30,
    bookTitle: "Book",
    title: relativeUri,
    author: null,
    coverUri: null,
    relativeUri,
    narrator: null,
    mimeType: "audio/mpeg",
  }
}

const ebookBook: ProgressDocumentBook = {
  title: "Book",
  ebook: {
    manifest: manifest(["OPS/chapter one.xhtml", "OPS/next.xhtml"]),
  },
}

const readaloudBook: ProgressDocumentBook = {
  title: "Book",
  readaloud: {
    epubManifest: manifest(["OPS/chapter.xhtml", "OPS/next.xhtml"]),
    audioManifest: manifest(["OPS/audio/one file.mp3"], [30]),
  },
}

test("emits a zero character offset and the manifest href", () => {
  const result = buildProgressDocument(
    record(
      "ebook",
      locator("OPS/chapter%20one.xhtml", {
        charOffset: 0,
        totalProgression: 0.25,
      }),
    ),
    ebookBook,
    device,
  )

  expect(result).toEqual({
    title: "Book",
    modified,
    device,
    progression: 0.25,
    references: ["OPS/chapter%20one.xhtml#char=0"],
  })
})

test("uses a legacy anchor and waits when no text reference exists", () => {
  const anchored = buildProgressDocument(
    record(
      "ebook",
      locator("OPS/chapter%20one.xhtml", {
        fragments: ["sentence-1"],
        totalProgression: 0.5,
      }),
    ),
    ebookBook,
    device,
  )
  const missing = buildProgressDocument(
    record(
      "ebook",
      locator("OPS/chapter%20one.xhtml", { totalProgression: 0.5 }),
    ),
    ebookBook,
    device,
  )

  expect(anchored?.references).toEqual(["OPS/chapter%20one.xhtml#sentence-1"])
  expect(missing).toBeNull()
})

test("derives text progression between saved positions", () => {
  const result = buildProgressDocument(
    record(
      "ebook",
      locator("OPS/chapter%20one.xhtml", {
        charOffset: 4,
        progression: 0.5,
      }),
    ),
    ebookBook,
    device,
    {
      positions: [
        locator("OPS/chapter%20one.xhtml", {
          progression: 0,
          totalProgression: 0.2,
        }),
        locator("OPS/chapter%20one.xhtml", {
          progression: 1,
          totalProgression: 0.4,
        }),
      ],
    },
  )

  expect(result?.progression).toBeCloseTo(0.3)
})

test("uses audio time and durations for audiobook progression", () => {
  const book: ProgressDocumentBook = {
    audiobook: { manifest: manifest(["one.mp3", "two.mp3"], [10, 30]) },
  }
  const value = record("audiobook", locator("two.mp3", { fragments: ["t=5"] }))

  const first = buildProgressDocument(value, book, device)
  const retry = buildProgressDocument(value, book, device)

  expect(first?.references).toEqual(["two.mp3#t=5"])
  expect(first?.progression).toBe(0.375)
  expect(retry).toEqual(first)
  expect(retry?.modified).toBe(modified)
})

test("derives an audio reference from chapter progression", () => {
  const book: ProgressDocumentBook = {
    audiobook: { manifest: manifest(["one.mp3", "two.mp3"], [10, 30]) },
  }
  const result = buildProgressDocument(
    record("audiobook", locator("two.mp3", { progression: 0.25 })),
    book,
    device,
  )

  expect(result?.references).toEqual(["two.mp3#t=7.5"])
  expect(result?.progression).toBe(0.4375)
})

test("maps total audio progression to the final track endpoint", () => {
  const book: ProgressDocumentBook = {
    audiobook: { manifest: manifest(["one.mp3", "two.mp3"], [10, 30]) },
  }
  const result = buildProgressDocument(
    record("audiobook", locator("two.mp3", { totalProgression: 1 })),
    book,
    device,
  )

  expect(result?.references).toEqual(["two.mp3#t=30"])
  expect(result?.progression).toBe(1)
})

test("does not derive audio time for a different track", () => {
  const book: ProgressDocumentBook = {
    audiobook: { manifest: manifest(["one.mp3", "two.mp3"], [10, 30]) },
  }
  const result = buildProgressDocument(
    record("audiobook", locator("two.mp3", { totalProgression: 0.1 })),
    book,
    device,
  )

  expect(result).toBeNull()
})

test("combines reader, sentence, and audio references for an open reader", () => {
  const value = locator("OPS/chapter.xhtml", {
    charOffset: 7,
    fragments: ["sentence-1"],
    totalProgression: 0.4,
  })
  const result = buildProgressDocument(
    record("readaloud", value),
    readaloudBook,
    device,
    {
      readerOpen: true,
      clip: clip({
        relativeUrl: "OPS/audio/one%20file.mp3",
      }),
    },
  )

  expect(result?.references).toEqual([
    "OPS/chapter.xhtml#char=7",
    "OPS/chapter.xhtml#sentence-1",
    "OPS/audio/one%20file.mp3#t=12.5",
  ])
})

test("prefers clip references while playing with the reader closed", () => {
  const reader = locator("OPS/chapter.xhtml", {
    charOffset: 99,
    totalProgression: 0.4,
  })
  const playback = locator("OPS/chapter.xhtml", {
    fragments: ["sentence-2"],
    totalProgression: 0.6,
  })
  const result = buildProgressDocument(
    record("readaloud", playback),
    readaloudBook,
    device,
    {
      readerOpen: false,
      playing: true,
      readerLocator: reader,
      clip: clip({ fragmentId: "sentence-2", start: 20 }),
    },
  )

  expect(result?.references).toEqual([
    "OPS/chapter.xhtml#sentence-2",
    "OPS/audio/one%20file.mp3#t=20",
  ])
  expect(result?.references.join(" ")).not.toContain("char=99")
})

test("adds clip references to an open reader during playback", () => {
  const reader = locator("OPS/chapter.xhtml", {
    charOffset: 99,
    totalProgression: 0.4,
  })
  const playback = locator("OPS/chapter.xhtml", {
    fragments: ["sentence-2"],
    totalProgression: 0.6,
  })
  const result = buildProgressDocument(
    record("readaloud", playback),
    readaloudBook,
    device,
    {
      readerOpen: true,
      playing: true,
      readerLocator: reader,
      clip: clip({ fragmentId: "sentence-2", start: 20 }),
    },
  )

  expect(result?.references).toEqual([
    "OPS/chapter.xhtml#char=99",
    "OPS/chapter.xhtml#sentence-2",
    "OPS/audio/one%20file.mp3#t=20",
  ])
})

test("uses whichever valid Readaloud references are available", () => {
  const value = locator("OPS/chapter.xhtml", { totalProgression: 0.2 })
  const textOnly = buildProgressDocument(
    record("readaloud", value),
    readaloudBook,
    device,
    { clip: clip({ relativeUrl: "not-in-the-manifest.mp3" }) },
  )
  const missing = buildProgressDocument(
    record("readaloud", value),
    readaloudBook,
    device,
  )

  expect(textOnly?.references).toEqual(["OPS/chapter.xhtml#sentence-1"])
  expect(missing).toBeNull()
})

test("does not invent progression when it cannot be derived", () => {
  const result = buildProgressDocument(
    record("ebook", locator("OPS/chapter%20one.xhtml", { charOffset: 2 })),
    ebookBook,
    device,
  )

  expect(result).toBeNull()
})

test("uses playback time when an audiobook locator has no time", () => {
  const book: ProgressDocumentBook = {
    audiobook: { manifest: manifest(["one.mp3", "two.mp3"], [10, 30]) },
  }
  const result = buildProgressDocument(
    record("audiobook", locator("two.mp3")),
    book,
    device,
    { playback: { track: track("two.mp3"), position: 5 } },
  )

  expect(result?.references).toEqual(["two.mp3#t=5"])
  expect(result?.progression).toBe(0.375)
})

test("does not mix an unrelated clip with a legacy text anchor", () => {
  const value = locator("OPS/chapter.xhtml", {
    fragments: ["sentence-1"],
    totalProgression: 0.2,
  })
  const result = buildProgressDocument(
    record("readaloud", value),
    readaloudBook,
    device,
    {
      playing: true,
      clip: clip({
        fragmentId: "sentence-2",
        textResource: "missing.xhtml",
        locator: locator("missing.xhtml"),
      }),
    },
  )

  expect(result?.references).toEqual(["OPS/audio/one%20file.mp3#t=12.5"])
})

test("restores an audio-only saved Readaloud reference", () => {
  const result = buildProgressDocument(
    record(
      "readaloud",
      locator("OPS/audio/one%20file.mp3", {
        fragments: ["t=4"],
        totalProgression: 0.2,
      }),
    ),
    readaloudBook,
    device,
  )

  expect(result?.references).toEqual(["OPS/audio/one%20file.mp3#t=4"])
})

test("matches a native absolute clip URL to its publication href", () => {
  const value = locator("OPS/chapter.xhtml", {
    fragments: ["sentence-1"],
    totalProgression: 0.4,
  })
  const result = buildProgressDocument(
    record("readaloud", value),
    readaloudBook,
    device,
    {
      clip: clip({
        relativeUrl: "file:///tmp/book/OPS/audio/one%20file.mp3",
      }),
    },
  )

  expect(result?.references).toContain("OPS/audio/one%20file.mp3#t=12.5")
})
