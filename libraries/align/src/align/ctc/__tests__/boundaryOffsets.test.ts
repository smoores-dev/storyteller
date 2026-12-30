import { randomUUID } from "node:crypto"
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"

import { afterAll, expect, it } from "vitest"

import { type ReportV4 } from "@storyteller/alignment-reports"

import { ctcAlign } from "../align.ts"

const START_OFFSET_BYTE = 44
const TRACK = "00001-00001.m4a"

const fixture = join("src", "align", "__fixtures__", "chaohuasishe")
const root = join(
  "src",
  "__fixtures__",
  "__output__",
  `offsets-${randomUUID()}`,
)

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
})

it("keeps a sentence whose start is shifted past the end of the audio", async () => {
  const audio = join(root, "audio")
  const emissions = join(root, "emissions")
  await mkdir(audio, { recursive: true })
  await mkdir(emissions, { recursive: true })
  await copyFile(join(fixture, "audio", TRACK), join(audio, TRACK))

  const name = "00001-00001.emissions"
  const bytes = await readFile(join(fixture, "emissions", name))
  bytes.writeFloatLE(60, START_OFFSET_BYTE)
  await writeFile(join(emissions, name), bytes)

  const reportsPath = join(root, "report.json")
  await ctcAlign(
    join(fixture, "text", "朝花夕拾.epub"),
    join(root, "aligned.epub"),
    emissions,
    audio,
    { granularity: "word", reportsPath },
  )

  const report = JSON.parse(await readFile(reportsPath, "utf-8")) as ReportV4
  expect(report.tracks.map((track) => track.name)).toEqual([TRACK])
})
