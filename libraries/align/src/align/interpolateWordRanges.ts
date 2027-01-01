import {
  type AudioRange,
  type RangeState,
  type SentenceRange,
  type WordRange,
} from "./getSentenceRanges.ts"

type TimelineClip = {
  range: AudioRange
  start: number
  end: number
  duration: number
}

type MatchedWord = {
  range: WordRange
  start: number
  end: number
  clipIndex: number
}

type WordSlot = {
  id: number
  weight: number
  matched: MatchedWord | null
}

type PositionedWord = {
  id: number
  range: AudioRange
  state: RangeState
  clipIndex: number
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), maximum)
}

function timelineClips(sentenceRange: SentenceRange): TimelineClip[] {
  let cursor = 0
  return sentenceRange.audioRanges.map((range) => {
    const duration = Math.max(0, range.end - range.start)
    const clip = {
      range,
      start: cursor,
      end: cursor + duration,
      duration,
    }
    cursor += duration
    return clip
  })
}

function locateMatchedWord(
  word: WordRange,
  clips: TimelineClip[],
): MatchedWord | null {
  if (word.end < word.start) return null

  for (const [clipIndex, clip] of clips.entries()) {
    const range = clip.range
    if (
      range.audiofile === word.audiofile &&
      word.start >= range.start &&
      word.end <= range.end &&
      word.start < range.end
    ) {
      return {
        range: word,
        start: clip.start + word.start - range.start,
        end: clip.start + word.end - range.start,
        clipIndex,
      }
    }
  }
  return null
}

function clipAtPosition(clips: TimelineClip[], position: number) {
  return (
    clips.find((clip) => position >= clip.start && position < clip.end) ??
    clips.find((clip) => position === clip.start) ??
    // SentenceRange guarantees at least one audio range.
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    clips[clips.length - 1]!
  )
}

function rangeInClip(
  clip: TimelineClip,
  start: number,
  end: number,
): AudioRange {
  const localStart = clamp(start - clip.start, 0, clip.duration)
  const localEnd = clamp(end - clip.start, 0, clip.duration)
  return {
    audiofile: clip.range.audiofile,
    start: clip.range.start + localStart,
    end: clip.range.start + Math.max(localStart, localEnd),
  }
}

function allocateCounts(total: number, weights: number[]): number[] {
  const counts = weights.map(() => 0)
  if (total <= 0) return counts

  const sum = weights.reduce((sum, weight) => sum + weight, 0)
  const raw = weights.map((weight) => (total * weight) / sum)
  for (const [index, value] of raw.entries()) {
    counts[index] = Math.floor(value)
  }

  const remainder = total - counts.reduce((sum, count) => sum + count, 0)
  const order = raw
    .map((value, index) => ({
      index,
      fraction: value - Math.floor(value),
    }))
    .toSorted((a, b) => b.fraction - a.fraction || a.index - b.index)
  for (let i = 0; i < remainder; i++) {
    const index = order[i % order.length]?.index
    if (index !== undefined) counts[index] = (counts[index] ?? 0) + 1
  }
  return counts
}

// Assign whole words to clips so interpolation never truncates a word at a
// file boundary.
function allocateGapWords(
  gapClips: {
    clip: TimelineClip
    clipIndex: number
    start: number
    end: number
  }[],
  wordCount: number,
) {
  const durations = gapClips.map(({ start, end }) => end - start)
  if (wordCount < gapClips.length) {
    return allocateCounts(wordCount, durations)
  }

  const counts = gapClips.map(() => 1)
  const extra = allocateCounts(wordCount - gapClips.length, durations)
  return counts.map((count, index) => count + (extra[index] ?? 0))
}

function expandPositionedWords(
  positioned: PositionedWord[],
  clips: TimelineClip[],
) {
  const wordsByClip = new Map<number, PositionedWord[]>()
  for (const word of positioned) {
    const clip = clips[word.clipIndex]
    if (!clip) continue
    const start = clamp(word.range.start, clip.range.start, clip.range.end)
    const end = clamp(word.range.end, clip.range.start, clip.range.end)
    word.range = { ...word.range, start, end: Math.max(start, end) }
    const group = wordsByClip.get(word.clipIndex) ?? []
    group.push(word)
    wordsByClip.set(word.clipIndex, group)
  }

  for (const [clipIndex, words] of wordsByClip) {
    const clip = clips[clipIndex]
    if (!clip) continue
    let index = 0
    while (index < words.length) {
      const word = words[index]
      if (!word || word.range.end > word.range.start) {
        index++
        continue
      }

      const runStart = index
      while (index < words.length) {
        const runWord = words[index]
        if (!runWord || runWord.range.end > runWord.range.start) break
        index++
      }
      const run = words.slice(runStart, index)
      const previous = words[runStart - 1]
      const next = words[index]
      const left = previous
        ? Math.max(clip.range.start, previous.range.end)
        : clip.range.start
      const right = next
        ? Math.min(clip.range.end, next.range.start)
        : clip.range.end
      const boundedLeft = clamp(left, clip.range.start, clip.range.end)
      const boundedRight = clamp(
        Math.max(right, boundedLeft),
        clip.range.start,
        clip.range.end,
      )
      const available = boundedRight - boundedLeft

      if (available <= 0) {
        // There is no space without moving a non-empty anchor. Keep the empty
        // range at the boundary rather than overlapping either anchor.
        for (const empty of run) {
          const position = clamp(empty.range.start, boundedLeft, boundedRight)
          empty.range = { ...empty.range, start: position, end: position }
        }
        continue
      }

      const step = available / run.length
      if (step <= 0.001) {
        // Shrink the expansion to fit every empty range in the available space.
        for (const [runIndex, empty] of run.entries()) {
          const start = clamp(
            boundedLeft + (available * runIndex) / run.length,
            boundedLeft,
            boundedRight,
          )
          const end = clamp(
            boundedLeft + (available * (runIndex + 1)) / run.length,
            boundedLeft,
            boundedRight,
          )
          empty.range = { ...empty.range, start, end: Math.max(start, end) }
        }
      } else {
        const used = 0.001 * run.length
        const latestStart = Math.max(boundedLeft, boundedRight - used)
        let cursor = clamp(
          run[0]?.range.start ?? boundedLeft,
          boundedLeft,
          latestStart,
        )
        for (const empty of run) {
          const start = clamp(cursor, boundedLeft, boundedRight)
          const end = clamp(cursor + 0.001, boundedLeft, boundedRight)
          empty.range = { ...empty.range, start, end: Math.max(start, end) }
          cursor += 0.001
        }
      }
    }
  }

  return positioned
}

function interpolateSentence(
  sentenceRange: SentenceRange,
  matchedWords: WordRange[],
  wordLengths: number[],
  clips: TimelineClip[],
): WordRange[] {
  const generatedState: RangeState =
    sentenceRange.state === "matched" ? "interpolated" : sentenceRange.state
  const matchedById = new Map<number, WordRange>()
  for (const word of matchedWords) {
    if (word.id >= 0 && word.id < wordLengths.length) {
      matchedById.set(word.id, word)
    }
  }

  const slots: WordSlot[] = wordLengths.map((length, id) => {
    const matched = matchedById.get(id)
    return {
      id,
      weight: length,
      matched: matched ? locateMatchedWord(matched, clips) : null,
    }
  })

  const positioned: PositionedWord[] = []
  let pending: WordSlot[] = []
  let cursor = 0
  const totalDuration = clips.at(-1)?.end ?? 0

  const fillPending = (end: number) => {
    if (pending.length === 0) return
    const gapStart = cursor
    const gapEnd = Math.max(cursor, end)
    const gapClips = clips.flatMap((clip, clipIndex) => {
      const start = Math.max(gapStart, clip.start)
      const clipEnd = Math.min(gapEnd, clip.end)
      return clipEnd > start ? [{ clip, clipIndex, start, end: clipEnd }] : []
    })

    if (gapEnd <= gapStart || gapClips.length === 0) {
      const clip = clipAtPosition(clips, gapStart)
      const range = rangeInClip(clip, gapStart, gapStart)
      for (const slot of pending) {
        positioned.push({
          id: slot.id,
          range,
          state: generatedState,
          clipIndex: clips.indexOf(clip),
        })
      }
    } else {
      const counts = allocateGapWords(gapClips, pending.length)
      let offset = 0
      for (const [index, gap] of gapClips.entries()) {
        const count = counts[index] ?? 0
        const slots = pending.slice(offset, offset + count)
        offset += count
        const totalWeight = slots.reduce((sum, slot) => sum + slot.weight, 0)
        let wordCursor = gap.start
        for (const [slotIndex, slot] of slots.entries()) {
          const start = wordCursor
          const slotEnd =
            slotIndex === slots.length - 1
              ? gap.end
              : start + ((gap.end - gap.start) * slot.weight) / totalWeight
          positioned.push({
            id: slot.id,
            range: rangeInClip(gap.clip, start, slotEnd),
            state: generatedState,
            clipIndex: gap.clipIndex,
          })
          wordCursor = slotEnd
        }
      }
    }

    cursor = gapEnd
    pending = []
  }

  for (const slot of slots) {
    const matched = slot.matched
    if (matched && matched.start >= cursor) {
      fillPending(matched.start)
      positioned.push({
        id: slot.id,
        range: matched.range,
        state: matched.range.state,
        clipIndex: matched.clipIndex,
      })
      cursor = matched.end
    } else {
      pending.push(slot)
    }
  }
  fillPending(totalDuration)

  return expandPositionedWords(positioned, clips).map((word) => ({
    id: word.id,
    sentenceId: sentenceRange.id,
    chapterId: sentenceRange.chapterId,
    state: word.state,
    ...word.range,
  }))
}

export function interpolateWordRanges(
  sentenceRanges: SentenceRange[],
  matchedWordRanges: WordRange[],
  wordLengths: number[][],
): WordRange[][] {
  const matchedBySentence = new Map<string, WordRange[]>()
  for (const word of matchedWordRanges) {
    const key = `${word.chapterId}\0${word.sentenceId}`
    const group = matchedBySentence.get(key) ?? []
    group.push(word)
    matchedBySentence.set(key, group)
  }

  const result: WordRange[][] = []
  for (const [index, sentenceRange] of sentenceRanges.entries()) {
    // oxlint-disable-next-line typescript/no-non-null-assertion
    const lengths = wordLengths[index]!
    if (lengths.length === 0) continue
    const clips = timelineClips(sentenceRange)
    const key = `${sentenceRange.chapterId}\0${sentenceRange.id}`
    const ranges = interpolateSentence(
      sentenceRange,
      matchedBySentence.get(key) ?? [],
      lengths,
      clips,
    )
    result.push(ranges)
  }
  return result
}
