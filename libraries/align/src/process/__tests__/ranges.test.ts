import assert from "node:assert"
import { randomUUID } from "node:crypto"
import { mkdir, rm } from "node:fs/promises"
import { extname, join } from "node:path"

import { describe, it } from "vitest"

import { detectVoiceActivity } from "@storyteller/ghost-story/vad"

import { cutFile, getTrackDuration } from "../../common/ffmpeg.ts"
import { chooseChapterCut, planTranscodeChunks } from "../ranges.ts"

describe("chooseChapterCut", () => {
  it("keeps a mark that already sits in a silence", () => {
    assert.deepStrictEqual(
      chooseChapterCut(100, [
        { start: 90, end: 91 },
        { start: 98, end: 103 },
      ]),
      { cut: 100, reason: "in-silence" },
    )
  })

  it("moves a mark placed just after a word onset back into the preceding pause", () => {
    // Night.m4b: marks land 0.06–0.25 s into the chapter's first word
    assert.deepStrictEqual(
      chooseChapterCut(2570.19, [
        { start: 2566.5, end: 2569.94 },
        { start: 2571.96, end: 2572.79 },
      ]),
      { cut: (2566.5 + 2569.94) / 2, reason: "moved" },
    )
  })

  it("moves a mark placed before the previous sentence finished forward into the following pause", () => {
    assert.deepStrictEqual(
      chooseChapterCut(100, [
        { start: 92, end: 94 },
        { start: 101.5, end: 103.5 },
      ]),
      { cut: 102.5, reason: "moved" },
    )
  })

  it("measures distance to the nearest edge, not the midpoint", () => {
    // The long pause before is closer than the short one after
    assert.deepStrictEqual(
      chooseChapterCut(100, [
        { start: 90, end: 99.5 },
        { start: 101, end: 101.5 },
      ]),
      { cut: 94.75, reason: "moved" },
    )
  })

  it("ignores gaps too short to be sentence breaks", () => {
    assert.deepStrictEqual(
      chooseChapterCut(100, [
        { start: 99.9, end: 100.1 },
        { start: 102, end: 104 },
      ]),
      { cut: 103, reason: "moved" },
    )
  })

  it("keeps the mark when no silence is within reach", () => {
    assert.deepStrictEqual(
      chooseChapterCut(100, [
        { start: 80, end: 82 },
        { start: 115, end: 117 },
      ]),
      { cut: 100, reason: "no-silence-nearby" },
    )
  })
})

/** The non-speech stretches within ±window seconds of `time`, relative to it. */
async function silencesAround(input: string, time: number, window: number) {
  const dir = join("src", "__fixtures__", "__output__", randomUUID())
  await mkdir(dir, { recursive: true })
  try {
    const probe = join(dir, `probe${extname(input)}`)
    await cutFile(input, probe, time - window, time + window)
    const timeline = await detectVoiceActivity(probe, {
      engine: "active-gate-og",
    })
    return timeline
      .filter((s) => !s.isSpeech)
      .map((s) => ({ start: s.startTime - window, end: s.endTime - window }))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/**
 * VAD segment edges shift by a few milliseconds depending on how the probe
 * window is cut, and a stream-copied probe window starts on a frame
 * boundary, so allow 100 ms.
 */
function assertInSilence(silences: { start: number; end: number }[]) {
  assert.ok(
    silences.some(
      (s) => s.start - 0.1 <= 0 && 0 <= s.end + 0.1 && s.end - s.start >= 0.25,
    ),
    `cut falls in speech; nearby silences: ${JSON.stringify(silences)}`,
  )
}

const melville = join(
  "src",
  "__fixtures__",
  "mp3",
  "mobydick_001_002_melville.mp3",
)

const sleepyHollow = join(
  "src",
  "__fixtures__",
  "mp3",
  "sleepy_hollow_irving_vbr.mp3",
)

describe("planTranscodeChunks", () => {
  it("plans a single chunk for a short file", async () => {
    const chunks = await planTranscodeChunks(sleepyHollow, 30, 4)
    assert.deepStrictEqual(chunks, [{ start: 0, end: 30 }])
  })

  it("tiles the duration and cuts inside pauses", async () => {
    const duration = await getTrackDuration(melville)
    const chunks = await planTranscodeChunks(melville, duration, 3)

    assert.strictEqual(chunks.length, 3)
    assert.strictEqual(chunks[0]?.start, 0)
    assert.strictEqual(chunks.at(-1)?.end, duration)

    for (let i = 0; i + 1 < chunks.length; i++) {
      const cut = chunks[i]?.end ?? 0
      const evenCut: number = (duration * (i + 1)) / chunks.length
      assert.ok(
        Math.abs(cut - evenCut) <= 11,
        `cut at ${cut} drifted from the even cut at ${evenCut}`,
      )
      assertInSilence(await silencesAround(melville, cut, 5))
    }
  })
})
