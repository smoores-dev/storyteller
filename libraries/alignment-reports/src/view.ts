import {
  type AlignmentDecisions,
  type ChapterDecision,
  NO_DECISIONS,
  chapterAligned,
  excludedByRule,
} from "./exclusions.ts"
import {
  type ReportSpan,
  type ReportSpineItem,
  type ReportTrack,
  type ReportV4,
  type SpineStatus,
  spanSentences,
} from "./index.ts"
import {
  ALIGNMENT_GRADES,
  type AlignmentGrade,
  type AlignmentReportSummary,
  type ReportView,
  type ViewSpineItem,
  type ViewTrack,
} from "./schema.ts"

export const SENTENCE_WEIGHT = 0.7

export const GAP_SECONDS = 1

type Graded = { grade: AlignmentGrade; band: number; score: number }

function graded(grade: AlignmentGrade, score: number): Graded {
  return { grade, band: ALIGNMENT_GRADES.indexOf(grade), score }
}

export function gradeForScore(
  sentenceScore: number | null,
  audioScore: number | null,
): Graded {
  if (sentenceScore === null || audioScore === null) {
    return graded("F", 0)
  }
  //   S ≥ 98% audio and ≥ 95% ebook
  // - A ≥ 95% both
  // - B ≥ 90% both check book
  // - C ≥ 90% audio, < 90% text -- check both
  // - D
  // - F < 50% either -- probably not fit for readaloud or sync

  const score =
    sentenceScore * SENTENCE_WEIGHT + audioScore * (1 - SENTENCE_WEIGHT)

  if (sentenceScore >= 94.5 && audioScore >= 98.5) {
    return graded("S", score)
  }

  if (sentenceScore >= 89.5 && audioScore >= 96.5) {
    return graded("A", score)
  }

  if (audioScore >= 96.5 && sentenceScore < 89.5) {
    return graded("B", score)
  }

  if (sentenceScore >= 89.5 && audioScore < 96.5) {
    return graded("C", score)
  }

  if (sentenceScore <= 50 && audioScore <= 50) {
    return graded("F", 0)
  }
  return graded("D", score)
}

export function fileName(path: string): string {
  return path.split("/").pop() ?? path
}

export function trackNameFromHref(href: string): string {
  const segments = (href.split(/[?#]/)[0] ?? href).split("/")
  const audioIndex = segments.indexOf("Audio")
  const name = segments.slice(audioIndex === -1 ? -1 : audioIndex + 1).join("/")
  try {
    return decodeURIComponent(name)
  } catch {
    return name
  }
}

export function stem(path: string): string {
  return fileName(path).replace(/\.[^.]+$/, "")
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

type TocEntry = { href?: string; title?: string; children?: TocEntry[] }

export type ManifestLike = {
  readingOrder?: { href?: string; title?: string; type?: string }[]
  resources?: { href?: string; type?: string }[]
  toc?: TocEntry[]
}

function indexManifest(manifest: ManifestLike | null | undefined): {
  titles: Map<string, string>
  readHrefs: Map<string, string>
} {
  const titles = new Map<string, string>()
  const readHrefs = new Map<string, string>()
  const visit = (entries: TocEntry[] | undefined) => {
    for (const entry of entries ?? []) {
      const key = entry.href ? stem(entry.href).toLowerCase() : null
      if (key && entry.title && !titles.has(key)) titles.set(key, entry.title)
      visit(entry.children)
    }
  }
  visit(manifest?.toc)
  for (const entry of manifest?.readingOrder ?? []) {
    const key = entry.href ? stem(entry.href).toLowerCase() : null
    if (!key || !entry.href) continue
    if (entry.title && !titles.has(key)) titles.set(key, entry.title)
    if (!readHrefs.has(key)) readHrefs.set(key, entry.href.split("#")[0] ?? "")
  }
  return { titles, readHrefs }
}

export function itemDecision(
  decisions: AlignmentDecisions | null | undefined,
  href: string,
): ChapterDecision | null {
  return decisions?.chapters[href] ?? null
}

export function hasText(status: SpineStatus): boolean {
  return status === "aligned" || status === "not-found"
}

export function wouldAlign(
  item: Pick<ReportSpineItem, "classification">,
  decision: ChapterDecision | null,
  autoExclude: boolean,
): boolean {
  if (!item.classification) return decision !== "excluded"
  return chapterAligned(item.classification, decision, autoExclude)
}

export function itemPending(
  item: Pick<ReportSpineItem, "status" | "classification">,
  decision: ChapterDecision | null,
  autoExclude: boolean,
): boolean {
  if (item.status === "audio-only") return false
  return (
    wouldAlign(item, decision, autoExclude) !== (item.status !== "excluded")
  )
}

export function mergeRanges(
  ranges: { start: number; end: number }[],
): { start: number; end: number }[] {
  const sorted = ranges
    .filter((range) => range.end > range.start)
    .toSorted((a, b) => a.start - b.start)
  const merged: { start: number; end: number }[] = []
  for (const range of sorted) {
    const last = merged.at(-1)
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end)
    } else {
      merged.push({ ...range })
    }
  }
  return merged
}

export function trackExcludedRanges(
  decisions: AlignmentDecisions | null | undefined,
  track: Pick<ReportTrack, "name" | "duration">,
): { start: number; end: number }[] {
  const ranges = (decisions?.audio ?? [])
    .filter((exclusion) => exclusion.track === track.name)
    .map((exclusion) => ({
      start: Math.max(0, exclusion.start ?? 0),
      end: Math.min(track.duration, exclusion.end ?? track.duration),
    }))
  return mergeRanges(ranges)
}

export function rangeSeconds(ranges: { start: number; end: number }[]): number {
  return ranges.reduce((sum, range) => sum + (range.end - range.start), 0)
}

export function creditedSentences(
  item: ReportSpineItem,
  spans: ReportSpan[],
): number {
  let credited = item.matchedSentenceCount
  for (const span of spans) {
    if (
      span.spine === item.index &&
      span.state === "interpolated" &&
      spanSentences(span) === 1
    ) {
      credited += 1
    }
  }
  return credited
}

export function summarizeReport(
  report: ReportV4,
  decisions?: AlignmentDecisions | null,
  audiobookDuration?: number | null,
): AlignmentReportSummary {
  let sentencesMatched = 0
  let sentencesTotal = 0
  let weightedConfidence = 0
  let confidenceWeight = 0
  let chapters = 0
  let approved = 0
  let excluded = 0
  let excludedByRuleCount = 0
  let review = 0
  let pending = 0
  let failed = 0

  const spansBySpine = new Map<number, ReportSpan[]>()
  for (const span of report.spans) {
    const list = spansBySpine.get(span.spine) ?? []
    list.push(span)
    spansBySpine.set(span.spine, list)
  }

  for (const item of report.spine) {
    const decision = itemDecision(decisions, item.href)
    if (itemPending(item, decision, report.autoExclude)) pending += 1
    if (item.status === "excluded") {
      if (decision === "excluded") excluded += 1
      else if (
        item.decision !== "excluded" &&
        excludedByRule(item.classification)
      ) {
        excludedByRuleCount += 1
      }
      continue
    }
    if (!hasText(item.status)) continue
    chapters += 1
    if (decision === "approved") approved += 1
    if (decision === "excluded") {
      excluded += 1
      continue
    }
    if (item.classification?.verdict === "review" && !decision) review += 1
    const credited = creditedSentences(item, spansBySpine.get(item.index) ?? [])
    const counted = decision === "approved" ? credited : item.sentenceCount
    const confidence =
      decision === "approved" ? 100 : item.score === null ? 0 : item.score
    sentencesMatched += credited
    sentencesTotal += counted
    weightedConfidence += confidence * counted
    confidenceWeight += counted
    if (item.sentenceCount > 0 && item.matchedSentenceCount === 0) failed += 1
  }

  let audioPlacedSeconds = 0
  let audioTotalSeconds = 0
  let excludedSeconds = 0
  let looseAudio = 0
  let looseSeconds = 0
  for (const track of report.tracks) {
    const masked = rangeSeconds(trackExcludedRanges(decisions, track))
    if (masked >= track.duration) {
      excludedSeconds += track.duration
      continue
    }
    excludedSeconds += masked
    const placed = track.matchedSeconds + track.interpolatedSeconds
    const total = track.duration - masked
    audioPlacedSeconds += placed
    audioTotalSeconds += total
    const loose = total - placed
    if (loose >= GAP_SECONDS) {
      looseAudio += 1
      looseSeconds += loose
    }
  }

  if (typeof audiobookDuration === "number" && audiobookDuration > 0) {
    audioTotalSeconds = Math.max(
      audiobookDuration - excludedSeconds,
      audioPlacedSeconds,
    )
    looseSeconds = audioTotalSeconds - audioPlacedSeconds
  }

  const sentenceCoverage =
    sentencesTotal > 0
      ? round(Math.min((sentencesMatched / sentencesTotal) * 100, 100))
      : null
  const audioCoverage =
    audioTotalSeconds > 0
      ? round(Math.min((audioPlacedSeconds / audioTotalSeconds) * 100, 100))
      : null

  return {
    ...gradeForScore(sentenceCoverage, audioCoverage),
    confidence:
      confidenceWeight > 0
        ? round(weightedConfidence / confidenceWeight)
        : null,
    sentenceCoverage,
    audioCoverage,
    sentencesMatched,
    sentencesTotal,
    audioPlacedSeconds: round(audioPlacedSeconds, 3),
    audioTotalSeconds: round(audioTotalSeconds, 3),
    chapters,
    approved,
    excluded,
    excludedByRule: excludedByRuleCount,
    review,
    pending,
    failed,
    looseAudio,
    looseSeconds: round(looseSeconds, 3),
  }
}

export function buildReportView(args: {
  report: ReportV4
  isPlayable?: (track: ReportTrack) => boolean
  decisions?: AlignmentDecisions | null
  ebookManifest?: ManifestLike | null
  audiobookDuration?: number | null
}): ReportView {
  const { report } = args
  const decisions = args.decisions ?? NO_DECISIONS
  const { titles, readHrefs } = indexManifest(args.ebookManifest)

  const items: ViewSpineItem[] = report.spine.map((item) => {
    const key = stem(item.href).toLowerCase()
    const title = item.title ?? titles.get(key) ?? null
    const judgment = itemDecision(decisions, item.href)
    return {
      ...item,
      title,
      label: title ?? stem(item.href),
      readHref: readHrefs.get(key) ?? null,
      judgment,
      pending: itemPending(item, judgment, report.autoExclude),
    }
  })

  const isPlayable = args.isPlayable ?? (() => true)
  const tracks: ViewTrack[] = report.tracks.map((track) => {
    const excludedRanges = trackExcludedRanges(decisions, track)
    return {
      ...track,
      playable: isPlayable(track),
      excluded: rangeSeconds(excludedRanges) >= track.duration,
      excludedRanges,
    }
  })

  return {
    audioAvailable: tracks.some((track) => track.playable),
    aligner: report.aligner,
    autoExclude: report.autoExclude,
    decisions,
    summary: summarizeReport(report, decisions, args.audiobookDuration),
    items,
    tracks,
    spans: report.spans,
    holes: report.holes,
    totals: report.totals,
  }
}
