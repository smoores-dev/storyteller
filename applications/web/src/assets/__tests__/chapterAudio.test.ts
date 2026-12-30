import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { Epub } from "@storyteller/epub"

import { readChapterAudio } from "@/assets/chapterAudio"

const TRANSCRIPTS = {
  "01.json": [
    { text: "a", startTime: 0, endTime: 0.4 },
    { text: "scandal", startTime: 0.5, endTime: 1 },
    { text: "one", startTime: 1.2, endTime: 1.5 },
    { text: "to", startTime: 1.5, endTime: 2 },
    { text: "sherlock", startTime: 2.1, endTime: 2.5 },
  ],
  "02.json": [
    { text: "holmes", startTime: 0, endTime: 0.8 },
    { text: "the", startTime: 1, endTime: 1.4 },
    { text: "end", startTime: 1.5, endTime: 2 },
  ],
}

function par(
  id: string,
  type: string,
  audio: string,
  start: number,
  end: number,
) {
  return `<par epub:type="storyteller:${type}"><text src="../Text/ch1.xhtml#${id}"/><audio src="../Audio/${audio}" clipBegin="${start.toFixed(3)}s" clipEnd="${end.toFixed(3)}s"/></par>`
}

function sentence(id: string, ...words: string[]) {
  return `<seq epub:type="text-range-small storyteller:matched" epub:textref="../Text/ch1.xhtml#${id}">${words.join("")}</seq>`
}

function overlay(...children: string[]) {
  return `<smil xmlns="http://www.w3.org/ns/SMIL" xmlns:epub="http://www.idpf.org/2007/ops" version="3.0"><body><seq epub:textref="../Text/ch1.xhtml" epub:type="chapter">${children.join("")}</seq></body></smil>`
}

let dir!: string

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "storyteller-chapter-audio-"))

  for (const [name, timeline] of Object.entries(TRANSCRIPTS)) {
    await writeFile(join(dir, name), JSON.stringify({ timeline }))
  }
})

afterAll(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe("readChapterAudio", () => {
  it.each([
    {
      timing: "sentence by sentence",
      smil: overlay(
        par("ch1-s0", "matched", "01.mp3", 0, 1),
        par("ch1-s1", "interpolated", "01.mp3", 1.2, 1.5),
        par("ch1-s2", "matched", "01.mp3", 1.5, 2.5),
        par("ch1-s2", "matched", "02.mp3", 0, 0.8),
        par("ch1-s2", "audio-only", "02.mp3", 1, 2),
      ),
    },
    {
      timing: "word by word",
      smil: overlay(
        sentence(
          "ch1-s0",
          par("ch1-s0-w0", "matched", "01.mp3", 0, 0.4),
          par("ch1-s0-w1", "matched", "01.mp3", 0.5, 1),
        ),
        par("ch1-s1", "interpolated", "01.mp3", 1.2, 1.5),
        sentence(
          "ch1-s2",
          par("ch1-s2-w0", "matched", "01.mp3", 1.5, 2),
          par("ch1-s2-w1", "matched", "01.mp3", 2.1, 2.5),
          par("ch1-s2-w2", "matched", "02.mp3", 0, 0.8),
        ),
        par("ch1-s2", "audio-only", "02.mp3", 1, 2),
      ),
    },
  ])(
    "returns one clip per sentence and file when timed $timing",
    async ({ smil }) => {
      using epub = await Epub.create(join(dir, "book.epub"), {
        title: "A Scandal in Bohemia",
        language: new Intl.Locale("en"),
        identifier: "chapter-audio",
      })
      const item = {
        id: "ch1_overlay",
        href: "MediaOverlays/ch1.smil",
        mediaType: "application/smil+xml",
      }
      await epub.addManifestItem(item, smil, "utf-8")

      const audio = await readChapterAudio(epub, item, {
        emissions: dir,
        transcriptions: dir,
      })

      expect(audio.source).toBe("transcription")
      expect(
        audio.clips.map((clip) => [
          clip.fragment,
          clip.audio,
          clip.start,
          clip.end,
          clip.audioOnly,
          clip.heard,
        ]),
      ).toEqual([
        ["ch1-s0", "01.mp3", 0, 1, false, "a scandal"],
        ["ch1-s1", "01.mp3", 1.2, 1.5, false, "one"],
        ["ch1-s2", "01.mp3", 1.5, 2.5, false, "to sherlock"],
        ["ch1-s2", "02.mp3", 0, 0.8, false, "holmes"],
        ["ch1-s2", "02.mp3", 1, 2, true, "the end"],
      ])
    },
  )
})
