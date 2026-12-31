import assert from "node:assert"

import { describe, it } from "vitest"

import { findAudioChapter, getAudioChapters } from "@/reader/audioChapters"
import type { TextAudioMap } from "@/store/readerRegistry"

type Clip = [text: string, audio: string, start: number, end: number]

function chaptersOf(
  clips: Clip[],
  toc: Record<string, string>,
  texts = Array.from(new Set(clips.map(([text]) => text))),
) {
  const textToAudioMap: TextAudioMap = new Map()
  for (const [text, href, start, end] of clips) {
    const entry = textToAudioMap.get(text) ?? {
      totalDuration: 0,
      clips: new Map(),
    }
    const duration = end - start
    entry.clips.set(href, { href, start, end, duration, type: "audio/mp4" })
    entry.totalDuration += duration
    textToAudioMap.set(text, entry)
  }

  return Object.fromEntries(
    getAudioChapters(
      texts,
      Object.entries(toc).map(([href, title]) => ({ href, title })),
      textToAudioMap,
    ),
  )
}

const TOC = { "1.xhtml": "I.", "2.xhtml": "II.", "3.xhtml": "III." }

describe("getAudioChapters", () => {
  it("splits one file with the whole book into its chapters", () => {
    assert.deepEqual(
      chaptersOf(
        [
          ["1.xhtml", "book.m4b", 12, 2480],
          ["2.xhtml", "book.m4b", 2489, 5100],
          ["3.xhtml", "book.m4b", 5114, 7680],
        ],
        TOC,
      ),
      {
        "book.m4b": [
          { title: "I.", start: 0, end: 2489 },
          { title: "II.", start: 2489, end: 5114 },
          { title: "III.", start: 5114, end: 7680 },
        ],
      },
    )
  })

  it("gives a file with one chapter that chapter", () => {
    assert.deepEqual(
      chaptersOf(
        [
          ["1.xhtml", "1.mp3", 0, 100],
          ["2.xhtml", "2.mp3", 0, 200],
        ],
        TOC,
      ),
      {
        "1.mp3": [{ title: "I.", start: 0, end: 100 }],
        "2.mp3": [{ title: "II.", start: 0, end: 200 }],
      },
    )
  })

  it("numbers the parts of a chapter that is spread over files", () => {
    assert.deepEqual(
      chaptersOf(
        [
          ["1.xhtml", "a.mp3", 0, 100],
          ["2.xhtml", "a.mp3", 100, 300],
          ["2.xhtml", "b.mp3", 0, 50],
          ["3.xhtml", "b.mp3", 60, 90],
        ],
        TOC,
      ),
      {
        "a.mp3": [
          { title: "I.", start: 0, end: 100 },
          { title: "II. [1/2]", start: 100, end: 300 },
        ],
        "b.mp3": [
          { title: "II. [2/2]", start: 0, end: 60 },
          { title: "III.", start: 60, end: 90 },
        ],
      },
    )
  })

  it("keeps texts that are not in the table of contents with their chapter", () => {
    assert.deepEqual(
      chaptersOf(
        [
          ["title.xhtml", "book.m4b", 0, 10],
          ["1.xhtml", "book.m4b", 10, 100],
          ["1b.xhtml", "book.m4b", 100, 200],
          ["2.xhtml", "book.m4b", 200, 300],
        ],
        TOC,
      ),
      {
        "book.m4b": [
          { title: null, start: 0, end: 10 },
          { title: "I.", start: 10, end: 200 },
          { title: "II.", start: 200, end: 300 },
        ],
      },
    )
  })

  it("leaves out chapters without audio", () => {
    assert.deepEqual(
      chaptersOf(
        [
          ["1.xhtml", "book.m4b", 0, 100],
          ["3.xhtml", "book.m4b", 100, 200],
        ],
        TOC,
        ["1.xhtml", "2.xhtml", "3.xhtml"],
      ),
      {
        "book.m4b": [
          { title: "I.", start: 0, end: 100 },
          { title: "III.", start: 100, end: 200 },
        ],
      },
    )
  })

  it("names a text after the first heading that points into it", () => {
    assert.deepEqual(
      chaptersOf([["1.xhtml", "book.m4b", 0, 100]], {
        "1.xhtml#one": "I.",
        "1.xhtml#two": "II.",
      }),
      { "book.m4b": [{ title: "I.", start: 0, end: 100 }] },
    )
  })

  it("has no title without a table of contents", () => {
    assert.deepEqual(chaptersOf([["1.xhtml", "book.m4b", 0, 100]], {}), {
      "book.m4b": [{ title: null, start: 0, end: 100 }],
    })
  })
})

describe("chapters that share a text file", () => {
  const TOC_ITEMS = [
    { href: "part.xhtml#one", title: "One" },
    { href: "part.xhtml#two", title: "Two" },
    { href: "part.xhtml#three", title: "Three" },
  ]

  const chaptersIn = (
    clips: { href: string; start: number; end: number }[],
    headings: [href: string, audioResource: string, start: number][],
  ) =>
    Object.fromEntries(
      getAudioChapters(
        ["part.xhtml"],
        TOC_ITEMS,
        new Map([
          [
            "part.xhtml",
            {
              totalDuration: 0,
              clips: new Map(
                clips.map((clip) => [
                  clip.href,
                  { ...clip, duration: 0, type: "audio/mp4" },
                ]),
              ),
            },
          ],
        ]),
        new Map(
          headings.map(([href, audioResource, start]) => [
            href,
            { audioResource, start },
          ]),
        ),
      ),
    )

  it("splits the audio at each heading", () => {
    assert.deepEqual(
      chaptersIn(
        [{ href: "book.m4b", start: 5, end: 300 }],
        [
          ["part.xhtml#one", "book.m4b", 5],
          ["part.xhtml#two", "book.m4b", 100],
          ["part.xhtml#three", "book.m4b", 200],
        ],
      ),
      {
        "book.m4b": [
          { title: "One", start: 0, end: 100 },
          { title: "Two", start: 100, end: 200 },
          { title: "Three", start: 200, end: 300 },
        ],
      },
    )
  })

  it("keeps one of two headings at the same sentence", () => {
    assert.deepEqual(
      chaptersIn(
        [{ href: "book.m4b", start: 5, end: 300 }],
        [
          ["part.xhtml#one", "book.m4b", 5],
          ["part.xhtml#two", "book.m4b", 200],
          ["part.xhtml#three", "book.m4b", 200],
        ],
      ),
      {
        "book.m4b": [
          { title: "One", start: 0, end: 200 },
          { title: "Two", start: 200, end: 300 },
        ],
      },
    )
  })

  it("names each audio file after its own chapter", () => {
    assert.deepEqual(
      chaptersIn(
        ["1.mp3", "2.mp3", "3.mp3"].map((href) => ({
          href,
          start: 0,
          end: 100,
        })),
        [
          ["part.xhtml#one", "1.mp3", 0],
          ["part.xhtml#two", "2.mp3", 0],
          ["part.xhtml#three", "3.mp3", 0],
        ],
      ),
      {
        "1.mp3": [{ title: "One", start: 0, end: 100 }],
        "2.mp3": [{ title: "Two", start: 0, end: 100 }],
        "3.mp3": [{ title: "Three", start: 0, end: 100 }],
      },
    )
  })

  it("does not name the end of an earlier chapter after the first heading", () => {
    assert.deepEqual(
      chaptersIn(
        [{ href: "book.m4b", start: 0, end: 300 }],
        [
          ["part.xhtml#one", "book.m4b", 50],
          ["part.xhtml#two", "book.m4b", 100],
        ],
      ),
      {
        "book.m4b": [
          { title: null, start: 0, end: 50 },
          { title: "One", start: 50, end: 100 },
          { title: "Two", start: 100, end: 300 },
        ],
      },
    )
  })

  it("follows a chapter into the next audio file", () => {
    assert.deepEqual(
      chaptersIn(
        [
          { href: "1.mp3", start: 0, end: 100 },
          { href: "2.mp3", start: 0, end: 100 },
        ],
        [
          ["part.xhtml#one", "1.mp3", 0],
          ["part.xhtml#two", "1.mp3", 60],
          ["part.xhtml#three", "2.mp3", 40],
        ],
      ),
      {
        "1.mp3": [
          { title: "One", start: 0, end: 60 },
          { title: "Two [1/2]", start: 60, end: 100 },
        ],
        "2.mp3": [
          { title: "Two [2/2]", start: 0, end: 40 },
          { title: "Three", start: 40, end: 100 },
        ],
      },
    )
  })
})

describe("findAudioChapter", () => {
  const chapters = [
    { title: "I.", start: 5, end: 100 },
    { title: "II.", start: 100, end: 200 },
  ]

  it.each([
    [0, "I."],
    [99, "I."],
    [99.98, "II."],
    [100, "II."],
    [500, "II."],
  ])("at %d seconds it is %s", (time, title) => {
    assert.equal(findAudioChapter(chapters, time)?.title, title)
  })

  it("has no chapter for a track without them", () => {
    assert.equal(findAudioChapter(undefined, 10), null)
    assert.equal(findAudioChapter([], 10), null)
  })
})
