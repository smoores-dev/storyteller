import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { resolveCtcRun } from "@storyteller/ghost-story"

import { hashAudioStream } from "../../common/ffmpeg.ts"
import { createLogger } from "../../common/logging.ts"
import { emit } from "../emit.ts"
import { emissionsMatchAudio } from "../identity.ts"

const fixtures = join("src", "__fixtures__", "mp3")
const melville = join(fixtures, "mobydick_001_002_melville.mp3")
const irving = join(fixtures, "sleepy_hollow_irving_vbr.mp3")

let root!: string
let audio!: string
let emissions!: string

async function writeCache(stem: string, audioHash?: string) {
  const run = resolveCtcRun({
    model: "quartznet15x5",
    language: "en",
    device: "cpu",
  })
  await writeFile(join(emissions, `${stem}.emissions`), "cached")
  await writeFile(
    join(emissions, `${stem}.identity`),
    JSON.stringify({
      engine: "ctc-local",
      model: run.variant,
      dtype: run.dtype,
      chunkSeconds: run.chunkSeconds,
      startOffsetSeconds: run.startOffsetSeconds,
      endOffsetSeconds: run.endOffsetSeconds,
      audioHash,
    }),
  )
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "storyteller-identity-test-"))
  audio = join(root, "audio")
  emissions = join(root, "emissions")
  await mkdir(join(audio, "CD1"), { recursive: true })
  await mkdir(join(emissions, "CD1"), { recursive: true })
  await copyFile(melville, join(audio, "CD1", "01.mp3"))
  await copyFile(irving, join(audio, "CD1", "02.mp3"))
  await writeCache(join("CD1", "01"), await hashAudioStream(melville))
  await writeCache(join("CD1", "02"), await hashAudioStream(irving))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe("emissionsMatchAudio", () => {
  it("accepts emissions made from the current audio", async () => {
    expect(await emissionsMatchAudio(audio, emissions)).toBe(true)
  })

  it("rejects a replaced recording with the same name", async () => {
    await copyFile(irving, join(audio, "CD1", "01.mp3"))
    expect(await emissionsMatchAudio(audio, emissions)).toBe(false)
  })

  it("rejects the same number of emissions under other names", async () => {
    await rm(join(emissions, "CD1"), { recursive: true })
    await writeCache("00001-00001")
    await writeCache("00001-00002")
    expect(await emissionsMatchAudio(audio, emissions)).toBe(false)
  })

  it("rejects leftover emissions", async () => {
    await writeCache("03", "SHA256=leftover")
    expect(await emissionsMatchAudio(audio, emissions)).toBe(false)
  })

  it("rejects emissions without an audio hash", async () => {
    await writeCache(join("CD1", "02"))
    expect(await emissionsMatchAudio(audio, emissions)).toBe(false)
  })

  it("rejects missing emissions", async () => {
    expect(await emissionsMatchAudio(audio, join(root, "none"))).toBe(false)
  })

  it("ignores excluded audio", async () => {
    await copyFile(irving, join(audio, "03.mp3"))
    expect(
      await emissionsMatchAudio(audio, emissions, {
        excludePaths: [join(audio, "03.mp3")],
      }),
    ).toBe(true)
  })
})

describe("emit", () => {
  function run(signal: AbortSignal, onStale: (message: string) => void) {
    const logger = createLogger("silent")
    vi.spyOn(logger, "warn").mockImplementation(onStale as never)
    return emit(audio, emissions, {
      engine: "ctc-local",
      model: "quartznet15x5",
      device: "cpu",
      language: new Intl.Locale("en"),
      signal,
      logger,
    })
  }

  it("reuses emissions made from the current audio", async () => {
    const onStale = vi.fn()
    await run(new AbortController().signal, onStale)
    expect(onStale).not.toHaveBeenCalled()
  })

  it("regenerates emissions for a replaced recording", async () => {
    await copyFile(irving, join(audio, "CD1", "01.mp3"))
    const { promise, resolve } = Promise.withResolvers<string>()
    const controller = new AbortController()
    await expect(
      run(controller.signal, (message) => {
        resolve(message)
        controller.abort(new Error("stop before transcribing"))
      }),
    ).rejects.toThrow("stop before transcribing")
    expect(await promise).toContain(join("CD1", "01.mp3"))
  })
})
