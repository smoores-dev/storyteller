import assert from "node:assert"
import { copyFile, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, extname, join } from "node:path"
import { cwd } from "node:process"

import { describe, expect, it } from "vitest"

import {
  emissionFilestem,
  listAudiobookFiles,
} from "../../process/audiobookFiles.ts"
import { EmissionsReader } from "../fs.ts"

const vocab = new Map([
  ["<blank>", 0],
  ["a", 1],
  ["b", 2],
  ["c", 3],
])
const blankId = 0
const secondsPerChunk = 25
const secondsPerFrame = 0.02
const framesPerChunk = 125
const emissions = [
  // file 1
  [0, -1, -2, -3],
  [-1, 0, -2, -3],
  [-2, -1, 0, -3],
  [-3, -2, -1, 0],
  [0, -1, -2, -3],
  // file 2
  [0, -1, -2, -3],
  [-1, 0, -2, -3],
  [-2, -1, 0, -3],
  [-3, -2, -1, 0],
  [0, -1, -2, -3],
]

describe("EmissionsReader", () => {
  it("orders emissions the same way as the audio they came from", async () => {
    const fixtures = join(cwd(), "src", "emit", "__fixtures__")
    const fixture = (await readdir(fixtures)).find((name) =>
      [".emissions", ".json"].includes(extname(name)),
    )!
    const dir = await mkdtemp(join(tmpdir(), "emissions-order-"))
    try {
      const stems = ["Dune", "Dune.Epilogue", "Dune-2", "Dune 10", "Dune (3)"]
      for (const stem of stems) {
        await copyFile(
          join(fixtures, fixture),
          join(dir, `${stem}${extname(fixture)}`),
        )
        await writeFile(join(dir, `${stem}.mp3`), "")
      }

      const audio = await listAudiobookFiles(dir)
      const reader = await EmissionsReader.from(dir)

      expect(
        reader.frameMap.map(([path]) => emissionFilestem(basename(path))),
      ).toEqual(audio.map(emissionFilestem))
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("should read header data correctly", async () => {
    const path = join(cwd(), "src", "emit", "__fixtures__")
    const reader = await EmissionsReader.from(path)

    assert.deepEqual(reader.vocab, vocab)
    assert.equal(reader.blankId, blankId)
    assert.deepEqual(reader.timings[0], {
      secondsPerChunk,
      secondsPerFrame,
      framesPerChunk,
      startOffsetSeconds: 0,
      endOffsetSeconds: 0,
    })
  })

  it("should iterate over frames", async () => {
    const path = join(cwd(), "src", "emit", "__fixtures__")
    const reader = await EmissionsReader.from(path)

    const rows: number[][] = []
    for await (const { values, frames, classes } of reader.blocks()) {
      for (let f = 0; f < frames; f++) {
        rows.push(Array.from(values.subarray(f * classes, (f + 1) * classes)))
      }
    }
    assert.deepEqual(rows, emissions)
  })

  it("should read chunks of frames", async () => {
    const path = join(cwd(), "src", "emit", "__fixtures__")
    const reader = await EmissionsReader.from(path)

    const { values, frames, classes } = await reader.readFrames(1, 2)
    assert.equal(frames, 1)
    assert.equal(classes, 4)
    assert.deepEqual(Array.from(values), emissions.slice(1, 2).flat())
  })

  it("should read chunks of frames across file boundaries", async () => {
    const path = join(cwd(), "src", "emit", "__fixtures__")
    const reader = await EmissionsReader.from(path)

    const { values, frames } = await reader.readFrames(2, 6)
    assert.equal(frames, 4)
    assert.deepEqual(Array.from(values), emissions.slice(2, 6).flat())
  })
})
