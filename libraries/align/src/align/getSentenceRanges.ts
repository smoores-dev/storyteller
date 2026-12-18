import {
  type AudioRange,
  type RangeState,
} from "@storyteller/alignment-reports"

export type { AudioRange, RangeState }

export class SentenceRange {
  constructor(
    public readonly id: number,
    public readonly chapterId: string,
    public readonly audioRanges: AudioRange[],
    public readonly state: RangeState = "matched",
  ) {
    if (audioRanges.length === 0) {
      throw new Error(
        `Sentence ${chapterId}#${id} must have at least one audio range`,
      )
    }
  }

  get first(): AudioRange {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return this.audioRanges[0]!
  }

  get last(): AudioRange {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return this.audioRanges.at(-1)!
  }

  get audiofiles(): string[] {
    return Array.from(new Set(this.audioRanges.map((r) => r.audiofile)))
  }

  withAudioRanges(audioRanges: AudioRange[]) {
    return new SentenceRange(this.id, this.chapterId, audioRanges, this.state)
  }
}

export type WordRange = {
  id: number
  chapterId: string
  sentenceId: number
  start: number
  end: number
  audiofile: string
  state: RangeState
}

/**
 * A clip may run this far back past the previous sentence's end before it is
 * treated as an audiobook narrating text out of order rather than as an
 * overlap. Overlaps come from a chapter's search pad and a straddling
 * sentence's extrapolated tail, so they stay within a few seconds.
 */
const MAX_OVERLAP_SECONDS = 30

/**
 * Consecutive sentences must not run backwards through the audio by a small
 * amount. Drop clips that end just before the previous sentence's last clip
 * and trim clips that overlap it.
 *
 * A clip that jumps back further than MAX_OVERLAP_SECONDS is not an overlap
 * but a block the audiobook narrates out of text order. Those are kept as
 * they are and the sequence restarts from them.
 */
export function enforceMonotonicAudioRanges(
  sentenceRanges: SentenceRange[],
  audiofiles: string[],
  audioFileDurations: Record<string, number>,
) {
  const fileOffsets = new Map<string, number>()
  let offset = 0
  for (const audiofile of audiofiles) {
    fileOffsets.set(audiofile, offset)
    offset += audioFileDurations[audiofile] ?? 0
  }
  const global = (audiofile: string, time: number) =>
    (fileOffsets.get(audiofile) ?? 0) + time

  let floor: AudioRange | null = null
  return sentenceRanges.map((sentenceRange) => {
    if (!floor) {
      floor = sentenceRange.last
      return sentenceRange
    }
    const floorEnd = global(floor.audiofile, floor.end)
    const kept: AudioRange[] = []
    for (const range of sentenceRange.audioRanges) {
      const start = global(range.audiofile, range.start)
      const end = global(range.audiofile, range.end)
      if (floorEnd - start > MAX_OVERLAP_SECONDS) {
        // Narrated out of order: keep, and measure what follows from here
        kept.push(range)
        floor = range
        continue
      }
      if (end <= floorEnd) continue
      kept.push(
        start < floorEnd
          ? { ...range, start: floor.end, audiofile: floor.audiofile }
          : range,
      )
      floor = range
    }
    if (kept.length === 0) {
      kept.push({
        audiofile: floor.audiofile,
        start: floor.end,
        end: floor.end,
      })
    }
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    floor = kept[kept.length - 1]!
    return sentenceRange.withAudioRanges(kept)
  })
}

/**
 * Apply a length-preserving transform to every clip of a list of sentence
 * ranges, in book order, and pack the results back into their sentences. This
 * lets the clip-level helpers below treat a sentence that spans several audio
 * files as a run of consecutive clips.
 */
function mapAudioRanges(
  sentenceRanges: SentenceRange[],
  transform: (ranges: AudioRange[]) => AudioRange[],
) {
  const transformed = transform(
    sentenceRanges.flatMap((sentenceRange) => sentenceRange.audioRanges),
  )
  let cursor = 0
  return sentenceRanges.map((sentenceRange) => {
    const count = sentenceRange.audioRanges.length
    const audioRanges = transformed.slice(cursor, cursor + count)
    cursor += count
    return sentenceRange.withAudioRanges(audioRanges)
  })
}

/**
 * Whisper sometimes provides words with no time information,
 * or start and end timestamps that are equal. EpubCheck complains
 * about these, so we nudge them out a bit to make sure that they're
 * not truly equal.
 */
export function expandEmptyAudioRanges<Range extends AudioRange>(
  ranges: Range[],
) {
  const expandedRanges: Range[] = []
  for (const range of ranges) {
    const previousRange = expandedRanges[expandedRanges.length - 1]
    if (!previousRange) {
      expandedRanges.push(range)
      continue
    }

    const nudged =
      previousRange.end > range.start &&
      previousRange.audiofile === range.audiofile
        ? { ...range, start: previousRange.end }
        : range

    const expanded =
      nudged.end <= nudged.start
        ? { ...nudged, end: nudged.start + 0.001 }
        : nudged

    expandedRanges.push(expanded)
  }
  return expandedRanges
}

export function expandEmptySentenceRanges(sentenceRanges: SentenceRange[]) {
  return mapAudioRanges(sentenceRanges, expandEmptyAudioRanges)
}

export function getChapterDuration(ranges: AudioRange[]) {
  let duration = 0
  let audiofile: string | null = null
  let start = 0
  let end = 0
  for (const range of ranges) {
    if (range.audiofile !== audiofile) {
      duration += end - start
      start = range.start
      audiofile = range.audiofile
    }
    end = range.end
  }
  duration += end - start
  return duration
}
