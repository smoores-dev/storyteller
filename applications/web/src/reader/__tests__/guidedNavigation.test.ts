import assert from "node:assert"

import {
  HttpFetcher,
  Link,
  Locator,
  LocatorLocations,
  Manifest,
  Publication,
} from "@readium/shared"
import { beforeEach, describe, it } from "vitest"

import { compareFilestems } from "@storyteller/align/process"

import { getFragmentForClip, getFragmentNavigation } from "@/reader/BookService"
import { registerMaps } from "@/store/listeners/bookOpeningListeners"
import {
  getClipForLocatorMultipleAudioForOneHtml,
  getGuideForTrack,
} from "@/store/listeners/helpers"
import {
  clearRegistry,
  getAudioToTextMap,
  registerPublication,
} from "@/store/readerRegistry"

type AudioRange = [audio: string, start: number, end: number]

type Highlight = [audio: string, seconds: number, fragment: string]

const BASE_URL = "http://localhost/read/"

const SENTENCES = ["ch1-s0", "ch1-s1", "ch1-s2", "ch2-s0", "ch2-s1", "ch2-s2"]

function textHref(id: string) {
  return `${id.split("-")[0]}.xhtml`
}

function clip(id: string, ...[audio, start, end]: AudioRange) {
  return {
    textref: `${textHref(id)}#${id}`,
    audioref: `${audio}#t=${start},${end}`,
  }
}

function words(id: string, ...ranges: AudioRange[]) {
  return {
    textref: `${textHref(id)}#${id}`,
    children: ranges.map((range, index) => clip(`${id}-w${index}`, ...range)),
  }
}

const SENTENCE_TIMED = {
  ch1: [
    clip("ch1-s0", "01.mp3", 0, 1.2),
    clip("ch1-s1", "01.mp3", 1.2, 1.5),
    clip("ch1-s2", "01.mp3", 1.5, 2.5),
  ],
  ch2: [
    clip("ch2-s0", "02.mp3", 0, 2.2),
    clip("ch2-s1", "02.mp3", 2.2, 3),
    clip("ch2-s1", "03.mp3", 0, 1),
    clip("ch2-s2", "03.mp3", 1, 3),
    clip("ch2-s2", "03.mp3", 3, 4),
  ],
}

const WORD_TIMED = {
  ch1: [
    clip("ch1-s1", "01.mp3", 1.2, 1.5),
    words("ch1-s0", ["01.mp3", 0, 0.4], ["01.mp3", 0.5, 1]),
    words("ch1-s2", ["01.mp3", 1.5, 1.7], ["01.mp3", 1.8, 2.5]),
  ],
  ch2: [
    clip("ch2-s2", "03.mp3", 3, 4),
    words("ch2-s0", ["02.mp3", 0, 0.9], ["02.mp3", 1, 2]),
    words("ch2-s1", ["02.mp3", 2.2, 3], ["03.mp3", 0, 0.8]),
    words("ch2-s2", ["03.mp3", 1, 1.9], ["03.mp3", 2, 2.8]),
  ],
}

const SENTENCE_HIGHLIGHTS: Highlight[] = [
  ["01.mp3", 0.2, "ch1-s0"],
  ["01.mp3", 0.7, "ch1-s0"],
  ["01.mp3", 1.1, "ch1-s0"],
  ["01.mp3", 1.3, "ch1-s1"],
  ["01.mp3", 1.6, "ch1-s2"],
  ["01.mp3", 2, "ch1-s2"],
  ["02.mp3", 0.5, "ch2-s0"],
  ["02.mp3", 1.2, "ch2-s0"],
  ["02.mp3", 2.5, "ch2-s1"],
  ["03.mp3", 0.5, "ch2-s1"],
  ["03.mp3", 1.2, "ch2-s2"],
  ["03.mp3", 3.5, "ch2-s2"],
]

const WORD_HIGHLIGHTS: Highlight[] = [
  ["01.mp3", 0.2, "ch1-s0-w0"],
  ["01.mp3", 0.7, "ch1-s0-w1"],
  ["01.mp3", 1.1, "ch1-s0-w1"],
  ["01.mp3", 1.3, "ch1-s1"],
  ["01.mp3", 1.6, "ch1-s2-w0"],
  ["01.mp3", 2, "ch1-s2-w1"],
  ["02.mp3", 0.5, "ch2-s0-w0"],
  ["02.mp3", 1.2, "ch2-s0-w1"],
  ["02.mp3", 2.5, "ch2-s1-w0"],
  ["03.mp3", 0.5, "ch2-s1-w1"],
  ["03.mp3", 1.2, "ch2-s2-w0"],
  ["03.mp3", 3.5, "ch2-s2"],
]

async function openBook(chapters: Record<string, object[]>) {
  const files = new Map<string, string>()
  const requests: string[] = []

  const readingOrder = Object.entries(chapters).map(([chapter, children]) => {
    const href = `${chapter}.xhtml`
    const guide = JSON.stringify({
      guided: [{ role: ["chapter"], textref: href, children }],
    })
    const ids = Array.from(guide.matchAll(/#(ch[^"]+)/g), ([, id]) => id)

    files.set(`${chapter}.json`, guide)
    files.set(
      href,
      `<body>${ids.map((id) => `<span id="${id}"></span>`).join("")}</body>`,
    )

    return {
      href,
      type: "application/xhtml+xml",
      alternate: [
        {
          href: `${chapter}.json`,
          type: "application/guided-navigation+json",
        },
      ],
    }
  })

  files.set(
    "positions.json",
    JSON.stringify({
      total: readingOrder.length,
      positions: readingOrder.map(({ href, type }, index) => ({
        href,
        type,
        locations: {
          position: index + 1,
          progression: 0,
          totalProgression: index / readingOrder.length,
        },
      })),
    }),
  )

  const manifest = Manifest.deserialize({
    metadata: { title: "Two chapters" },
    links: [
      {
        href: "positions.json",
        type: "application/vnd.readium.position-list+json",
      },
    ],
    readingOrder,
  })
  assert.ok(manifest)
  manifest.setSelfLink(`${BASE_URL}manifest.json`)

  const publication = new Publication({
    manifest,
    fetcher: new HttpFetcher((input) => {
      const path = new Request(input).url.slice(BASE_URL.length)
      requests.push(path)
      const file = files.get(path)

      return Promise.resolve(
        new Response(file ?? null, { status: file ? 200 : 404 }),
      )
    }, BASE_URL),
  })

  clearRegistry()
  registerPublication(publication)
  await registerMaps(publication)
  requests.length = 0

  return { publication, requests }
}

function locatorFor(id: string) {
  return new Locator({
    href: textHref(id),
    type: "application/xhtml+xml",
    locations: new LocatorLocations({ fragments: [id] }),
  })
}

async function highlightAt(
  publication: Publication,
  audio: string,
  seconds: number,
) {
  const [guide] = (await getGuideForTrack(publication, audio, seconds)) ?? []
  const fragment = guide && (await getFragmentForClip(guide, audio, seconds))

  return fragment?.locator?.locations.fragments[0]
}

async function neighbours(publication: Publication, id: string) {
  const guide = await publication.guideForLink(new Link({ href: textHref(id) }))
  assert.ok(guide)
  const { previousFragment, nextFragment } = getFragmentNavigation(
    locatorFor(id),
    guide,
  )

  return [previousFragment?.fragment, id, nextFragment?.fragment]
}

describe.each([
  {
    timing: "word by word",
    chapters: WORD_TIMED,
    highlights: WORD_HIGHLIGHTS,
  },
  {
    timing: "sentence by sentence",
    chapters: SENTENCE_TIMED,
    highlights: SENTENCE_HIGHLIGHTS,
  },
])("a book timed $timing", ({ chapters, highlights }) => {
  let book!: Awaited<ReturnType<typeof openBook>>

  beforeEach(async () => {
    book = await openBook(chapters)
  })

  it("moves the highlight with the audio", async () => {
    const seen: unknown[] = []
    for (const [audio, seconds] of highlights) {
      seen.push([
        audio,
        seconds,
        await highlightAt(book.publication, audio, seconds),
      ])
    }

    assert.deepEqual(seen, highlights)
  })

  it("fetches a chapter's guide once while it plays", async () => {
    for (const [audio, seconds] of highlights) {
      await highlightAt(book.publication, audio, seconds)
    }

    assert.deepEqual(
      book.requests.filter((path) => /^ch\d\.json$/.test(path)),
      ["ch1.json", "ch2.json"],
    )
  })

  it("plays a tapped sentence from its start", async () => {
    const starts: unknown[] = []
    for (const id of SENTENCES) {
      const tapped = await getClipForLocatorMultipleAudioForOneHtml(
        locatorFor(id),
      )
      starts.push([id, tapped?.audioResource, tapped?.start])
    }

    assert.deepEqual(starts, [
      ["ch1-s0", "01.mp3", 0],
      ["ch1-s1", "01.mp3", 1.2],
      ["ch1-s2", "01.mp3", 1.5],
      ["ch2-s0", "02.mp3", 0],
      ["ch2-s1", "02.mp3", 2.2],
      ["ch2-s2", "03.mp3", 1],
    ])
  })

  it("steps from sentence to sentence", async () => {
    assert.deepEqual(
      await Promise.all(
        SENTENCES.map((id) => neighbours(book.publication, id)),
      ),
      [
        [undefined, "ch1-s0", "ch1-s1"],
        ["ch1-s0", "ch1-s1", "ch1-s2"],
        ["ch1-s1", "ch1-s2", undefined],
        [undefined, "ch2-s0", "ch2-s1"],
        ["ch2-s0", "ch2-s1", "ch2-s2"],
        ["ch2-s1", "ch2-s2", undefined],
      ],
    )
  })

  it("gives the player every audio file at its full length", () => {
    assert.deepEqual(
      Array.from(getAudioToTextMap() ?? [], ([href, track]) => [
        href,
        track.start,
        track.end,
        track.duration,
      ]),
      [
        ["01.mp3", 0, 2.5, 2.5],
        ["02.mp3", 0, 3, 3],
        ["03.mp3", 0, 4, 4],
      ],
    )
  })
})

it("steps from the word being read to the sentence next to it", async () => {
  const { publication } = await openBook(WORD_TIMED)

  assert.deepEqual(
    await Promise.all(
      ["ch1-s0-w1", "ch2-s1-w1"].map((id) => neighbours(publication, id)),
    ),
    [
      [undefined, "ch1-s0-w1", "ch1-s1"],
      ["ch2-s0", "ch2-s1-w1", "ch2-s2"],
    ],
  )
})

it("orders the audio files of a chapter the way the aligner does", async () => {
  await openBook({
    ch1: [
      clip("ch1-s1", "Teil%2010.mp3", 0, 1),
      words("ch1-s0", ["Teil%202.mp3", 0, 1]),
      words("ch1-s2", ["Teil%2010.Bonus.mp3", 0, 1]),
      words("ch1-s3", ["%C3%9Cber%20den%20Autor.mp3", 0, 1]),
    ],
  })

  assert.deepEqual(
    Array.from(getAudioToTextMap()?.keys() ?? [], (href) =>
      decodeURIComponent(href),
    ),
    [
      "Über den Autor.mp3",
      "Teil 10.Bonus.mp3",
      "Teil 10.mp3",
      "Teil 2.mp3",
    ].toSorted(compareFilestems),
  )
})
