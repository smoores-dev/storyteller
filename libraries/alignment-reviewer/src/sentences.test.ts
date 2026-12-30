import { describe, expect, it } from "vitest"

import { readingFragment, sentencesOf } from "./sentences.ts"

type AudioRange = [audio: string, start: number, end: number]

const CHAPTER = "OEBPS/Text/ch1.xhtml"

function clip(id: string, ...[audio, start, end]: AudioRange) {
  return {
    textref: `${CHAPTER}#${id}`,
    audioref: `OEBPS/Audio/${audio}#t=${start},${end}`,
  }
}

function words(id: string, ...ranges: AudioRange[]) {
  return {
    textref: `${CHAPTER}#${id}`,
    children: ranges.map((range, index) => clip(`${id}-w${index}`, ...range)),
  }
}

function chapter(...children: object[]) {
  return { guided: [{ role: ["chapter"], textref: CHAPTER, children }] }
}

const heading = words("ch1-s0", ["01.mp3", 0, 0.4], ["01.mp3", 0.5, 1])
const numeral = clip("ch1-s1", "01.mp3", 1.2, 1.5)
const acrossFiles = words(
  "ch1-s2",
  ["01.mp3", 1.5, 2],
  ["01.mp3", 2.1, 2.5],
  ["02.mp3", 0, 0.8],
)
const closing = words("ch1-s3", ["02.mp3", 1, 1.9], ["02.mp3", 2, 2.8])

const role = ["text-range-small", "storyteller:matched"]

describe.each([
  {
    guide: "sentence by sentence",
    document: chapter(
      clip("ch1-s0", "01.mp3", 0, 1),
      clip("ch1-s1", "01.mp3", 1.2, 1.5),
      clip("ch1-s2", "01.mp3", 1.5, 2.5),
      clip("ch1-s2", "02.mp3", 0, 0.8),
      clip("ch1-s3", "02.mp3", 1, 2.8),
    ),
  },
  {
    guide: "word by word, from Readium",
    document: chapter(numeral, heading, acrossFiles, closing),
  },
  {
    guide: "word by word, from the aligner",
    document: chapter(
      { ...heading, role },
      { ...numeral, role: ["storyteller:interpolated"] },
      { ...acrossFiles, role },
      { ...closing, role },
    ),
  },
])("a chapter timed $guide", ({ document }) => {
  const sentences = sentencesOf(document)

  it("lists every sentence from its first word to its last", () => {
    expect(
      sentences.map(({ fragmentId, track, start, end }) => [
        fragmentId,
        track,
        start,
        end,
      ]),
    ).toEqual([
      ["ch1-s0", "01.mp3", 0, 1],
      ["ch1-s1", "01.mp3", 1.2, 1.5],
      ["ch1-s2", "01.mp3", 1.5, 2.5],
      ["ch1-s2", "02.mp3", 0, 0.8],
      ["ch1-s3", "02.mp3", 1, 2.8],
    ])
  })

  it.each([
    ["01.mp3", 0.2, "ch1-s0"],
    ["01.mp3", 0.45, "ch1-s0"],
    ["01.mp3", 1.1, "ch1-s0"],
    ["01.mp3", 1.3, "ch1-s1"],
    ["01.mp3", 2.05, "ch1-s2"],
    ["01.mp3", 2.6, null],
    ["02.mp3", 0.5, "ch1-s2"],
    ["02.mp3", 1.95, "ch1-s3"],
    ["02.mp3", 3, null],
  ])("knows what is being read in %s at %d s", (track, time, fragment) => {
    expect(readingFragment(sentences, track, time)).toBe(fragment)
  })
})
