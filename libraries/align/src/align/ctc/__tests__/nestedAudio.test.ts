import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { promisify } from "node:util"

import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { type ReportV4 } from "@storyteller/alignment-reports"
import { Epub } from "@storyteller/epub"

import { isVbrMp3 } from "../../../common/ffmpeg.ts"
import { ctcAlign } from "../align.ts"

const execFileAsync = promisify(execFile)

const fixture = join("src", "align", "__fixtures__", "peter-and-wendy")
const root = join("src", "__fixtures__", "__output__", `nested-${randomUUID()}`)
const audiobook = join(root, "audio")
const emissions = join(root, "emissions")
const output = join(root, "aligned.epub")
const reportPath = join(root, "report.json")

const discs = [
  { name: "Disc 1", track: "00000-00001-00002", quality: ["-q:a", "5"] },
  { name: "Disc 2", track: "00000-00002-00002", quality: ["-b:a", "64k"] },
]

async function align(track?: string) {
  await ctcAlign(
    join(fixture, "text", "Peter and Wendy.epub"),
    output,
    emissions,
    audiobook,
    {
      granularity: "sentence",
      reportsPath: reportPath,
      ...(track && {
        decisions: { chapters: {}, audio: [{ track, start: null, end: null }] },
      }),
    },
  )
  return JSON.parse(await readFile(reportPath, "utf-8")) as ReportV4
}

beforeAll(async () => {
  for (const { name, track, quality } of discs) {
    await mkdir(join(audiobook, name), { recursive: true })
    await mkdir(join(emissions, name), { recursive: true })
    await execFileAsync("ffmpeg", [
      "-nostdin",
      "-i",
      join(fixture, "audio", `${track}.mp4`),
      "-map",
      "0:a",
      "-c:a",
      "libmp3lame",
      ...quality,
      join(audiobook, name, "01.mp3"),
    ])
    await copyFile(
      join(fixture, "emissions", `${track}.mp4.emissions`),
      join(emissions, name, "01.emissions"),
    )
  }
}, 120_000)

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
})

describe("ctcAlign with repeated file names", () => {
  it(
    "embeds every track and converts VBR MP3s",
    { timeout: 300_000 },
    async () => {
      const source = join(audiobook, "Disc 1", "01.mp3")
      const sourceBytes = await readFile(source)
      expect(await isVbrMp3(source)).toBe(true)

      const report = await align()
      expect(report.tracks.map((track) => track.name)).toEqual([
        "Disc 1/01.mp3",
        "Disc 2/01.mp3",
      ])

      for (const track of report.tracks) {
        expect(track.source).toEqual({
          file: track.name,
          start: 0,
          end: track.duration,
          title: null,
        })
      }

      using epub = await Epub.from(output)
      const manifest = Object.values(await epub.getManifest())
      const audio = manifest.filter((item) =>
        item.mediaType?.startsWith("audio/"),
      )
      const hrefs = audio.map((item) => item.href).toSorted()
      expect(hrefs).toEqual(["Audio/Disc%201/01.mp3", "Audio/Disc%202/01.mp3"])

      const referenced = new Set<string>()
      for (const item of manifest) {
        if (item.mediaType !== "application/smil+xml") continue
        const smil = await epub.readItemContents(item.id, "utf-8")
        for (const [, src] of smil.matchAll(
          /<audio[^>]* src="\.\.\/([^"]+)"/g,
        )) {
          referenced.add(src!)
        }
      }
      expect([...referenced].toSorted()).toEqual(hrefs)

      const embedded = async (href: string) =>
        epub.readItemContents(audio.find((item) => item.href === href)!.id)
      expect(
        Buffer.from(await embedded("Audio/Disc%202/01.mp3")).equals(
          await readFile(join(audiobook, "Disc 2", "01.mp3")),
        ),
      ).toBe(true)

      const converted = join(root, "embedded.mp3")
      await writeFile(converted, await embedded("Audio/Disc%201/01.mp3"))
      expect(await isVbrMp3(converted)).toBe(false)
      expect((await readFile(source)).equals(sourceBytes)).toBe(true)
    },
  )

  it("excludes only the chosen track", { timeout: 300_000 }, async () => {
    const report = await align("Disc 2/01.mp3")

    expect(report.tracks.map((track) => track.excluded.length)).toEqual([0, 1])
  })
})
