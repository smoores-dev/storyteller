import { randomUUID } from "node:crypto"
import { mkdir, rm } from "node:fs/promises"
import { extname, join } from "node:path"

import { type Logger } from "pino"

import { scratchPath } from "@storyteller/fs"
import { detectVoiceActivity } from "@storyteller/ghost-story/vad"

import { cutFile } from "../common/ffmpeg.ts"

/**
 * Gaps shorter than this are breaths between words, not breaks between
 * sentences, so they are never used as cut points.
 */
const MIN_SILENCE_SECONDS = 0.25

/** How far, in seconds, a chapter mark may be moved to reach a silence */
const CHAPTER_CUT_MAX_DISTANCE_SECONDS = 10

/** Audio inspected on either side of a chapter mark */
const CHAPTER_CUT_WINDOW_SECONDS = 20

/** Chunks shorter than this cost more in process-spawn overhead than they save */
const MIN_CHUNK_SECONDS = 60

export interface TranscodeChunk {
  start: number
  end: number
}

/**
 * Plans the chunks for a parallel transcode of one file: cuts evenly by
 * duration, then moves each cut to a nearby silence. Chunks stay at
 * least 5 seconds long.
 */
export async function planTranscodeChunks(
  input: string,
  duration: number,
  count: number,
  signal?: AbortSignal | null,
  logger?: Logger | null,
): Promise<TranscodeChunk[]> {
  const chunkCount = Math.min(
    count,
    Math.max(1, Math.floor(duration / MIN_CHUNK_SECONDS)),
  )

  if (chunkCount <= 1) {
    return [{ start: 0, end: duration }]
  }

  const ranges: TranscodeChunk[] = []
  let previousEnd = 0
  for (let i = 1; i < chunkCount; i++) {
    const cut = (duration * i) / chunkCount
    ranges.push({ start: previousEnd, end: cut })
    previousEnd = cut
  }

  ranges.push({ start: previousEnd, end: duration })

  await moveCutsToSilence(input, ranges, signal, logger)

  return ranges
}

async function moveCutsToSilence(
  input: string,
  ranges: TranscodeChunk[],
  signal?: AbortSignal | null,
  logger?: Logger | null,
) {
  const tmpDir = scratchPath(`storyteller-align-chapter-cuts-${randomUUID()}`)

  await using stack = new AsyncDisposableStack()
  stack.defer(async () => {
    await rm(tmpDir, { recursive: true, force: true })
  })
  await mkdir(tmpDir, { recursive: true })

  for (let i = 0; i + 1 < ranges.length; i++) {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const range = ranges[i]!
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const next = ranges[i + 1]!
    if (signal?.aborted) throw new Error("Aborted")

    const mark = range.end
    const silences = await findSilences(
      input,
      Math.max(range.start, mark - CHAPTER_CUT_WINDOW_SECONDS),
      Math.min(next.end, mark + CHAPTER_CUT_WINDOW_SECONDS),
      join(tmpDir, `${i}${extname(input)}`),
      signal,
      logger,
    )

    const { cut, reason } = chooseChapterCut(mark, silences)
    if (reason === "in-silence") continue
    if (reason === "no-silence-nearby") {
      logger?.warn(
        `Chapter mark at ${mark}s in ${input} falls in speech with no silence within ${CHAPTER_CUT_MAX_DISTANCE_SECONDS}s; cutting on the mark`,
      )
      continue
    }

    logger?.info(
      `Chapter mark at ${mark}s in ${input} falls in speech; moving the cut to ${cut}s`,
    )
    range.end = cut
    next.start = cut
  }
}

/**
 * Pick where to cut for a chapter mark, given the silences around it. The
 * mark is kept when it already sits in a silence; otherwise the cut moves to
 * the midpoint of the nearest silence, as long as one is within reach.
 */
export function chooseChapterCut(
  mark: number,
  silences: TranscodeChunk[],
  {
    maxDistance = CHAPTER_CUT_MAX_DISTANCE_SECONDS,
    minSilence = MIN_SILENCE_SECONDS,
  }: { maxDistance?: number; minSilence?: number } = {},
): { cut: number; reason: "in-silence" | "moved" | "no-silence-nearby" } {
  const candidates = silences.filter((s) => s.end - s.start >= minSilence)

  if (candidates.some((s) => s.start <= mark && mark <= s.end)) {
    return { cut: mark, reason: "in-silence" }
  }

  const distance = (s: TranscodeChunk) =>
    mark < s.start ? s.start - mark : mark - s.end

  let nearest: TranscodeChunk | null = null
  for (const silence of candidates) {
    if (!nearest || distance(silence) < distance(nearest)) nearest = silence
  }

  if (!nearest || distance(nearest) > maxDistance) {
    return { cut: mark, reason: "no-silence-nearby" }
  }

  return { cut: (nearest.start + nearest.end) / 2, reason: "moved" }
}

/**
 * The stretches of `input` between `from` and `to` (seconds) that the VAD
 * considers non-speech, in absolute seconds. Returns an empty array when
 * ffmpeg produces no audio for the window, which happens when it has
 * misjudged the track's duration near its end.
 */
async function findSilences(
  input: string,
  from: number,
  to: number,
  tmpFilepath: string,
  signal?: AbortSignal | null,
  logger?: Logger | null,
): Promise<TranscodeChunk[]> {
  await cutFile(input, tmpFilepath, from, to, signal, logger)

  const timeline = await detectVoiceActivity(tmpFilepath, {
    engine: "active-gate-og",
  })

  return timeline
    .filter((segment) => !segment.isSpeech)
    .map((segment) => ({
      start: segment.startTime + from,
      end: segment.endTime + from,
    }))
}
