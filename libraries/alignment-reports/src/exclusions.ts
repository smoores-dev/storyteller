export const EXCLUSION_SOURCES = [
  "linear",
  "nav",
  "media-type",
  "landmark",
  "content-type",
  "guide",
  "title",
  "filename",
  "no-text",
] as const
export type ExclusionSource = (typeof EXCLUSION_SOURCES)[number]

export const EXCLUSION_VERDICTS = ["exclude", "review", "include"] as const
export type ExclusionVerdict = (typeof EXCLUSION_VERDICTS)[number]

export const SPINE_ZONES = ["front", "body", "back"] as const
export type SpineZone = (typeof SPINE_ZONES)[number]

export type ExclusionSignal = {
  source: ExclusionSource
  value: string
  verdict: ExclusionVerdict
  division?: boolean
}

export type SpineClassification = {
  index: number
  id: string
  href: string
  zone: SpineZone
  verdict: ExclusionVerdict
  decidedBy: ExclusionSignal | null
  signals: ExclusionSignal[]
}

export const CHAPTER_DECISIONS = ["excluded", "included", "approved"] as const
export type ChapterDecision = (typeof CHAPTER_DECISIONS)[number]

export type AudioExclusion = {
  track: string
  start: number | null
  end: number | null
}

export type AlignmentDecisions = {
  chapters: Record<string, ChapterDecision>
  audio: AudioExclusion[]
}

export const NO_DECISIONS: AlignmentDecisions = { chapters: {}, audio: [] }

export type ExclusionOptions = {
  decisions: AlignmentDecisions
  autoExclude: boolean
}

export const NO_EXCLUSIONS: ExclusionOptions = {
  decisions: NO_DECISIONS,
  autoExclude: true,
}

const MECHANICAL_SOURCES = new Set<ExclusionSource>([
  "linear",
  "nav",
  "media-type",
  "no-text",
])

const ZONE_FRACTION = 0.15

const ZONE_MIN_ITEMS = 6

export function spineZone(index: number, length: number): SpineZone {
  if (length < 2) return "body"
  const fraction = index / (length - 1)
  const floor = Math.min(ZONE_MIN_ITEMS, Math.floor(length / 2))
  if (fraction <= ZONE_FRACTION || index < floor) return "front"
  if (fraction >= 1 - ZONE_FRACTION || index >= length - floor) return "back"
  return "body"
}

export function chapterAligned(
  classification: Pick<SpineClassification, "verdict" | "decidedBy">,
  decision: ChapterDecision | null | undefined,
  autoExclude: boolean,
): boolean {
  if (decision === "excluded") {
    return false
  }
  if (decision) {
    return true
  }
  if (classification.verdict !== "exclude" || !classification.decidedBy) {
    return true
  }
  if (autoExclude) {
    return false
  }
  return !MECHANICAL_SOURCES.has(classification.decidedBy.source)
}

export function isMechanical(source: ExclusionSource): boolean {
  return MECHANICAL_SOURCES.has(source)
}

export function excludedByRule(
  classification: Pick<SpineClassification, "verdict" | "decidedBy"> | null,
): boolean {
  return (
    !!classification?.decidedBy &&
    classification.verdict === "exclude" &&
    !MECHANICAL_SOURCES.has(classification.decidedBy.source)
  )
}
