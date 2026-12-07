export type RangeState = "matched" | "interpolated" | "unmatched" | "dropped"

export type AudioRange = {
  start: number
  end: number
  audiofile: string
}

export interface SentenceRange {
  readonly id: number
  readonly chapterId: string
  readonly audioRanges: AudioRange[]
  readonly state: RangeState

  first: AudioRange
  last: AudioRange
  audiofiles: string[]
  withAudioRanges: (audioRanges: AudioRange[]) => SentenceRange
}
