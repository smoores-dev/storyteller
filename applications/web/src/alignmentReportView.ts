import type z from "zod"

import {
  type AlignmentDecisions,
  type AudioExclusion,
  type ChapterDecision,
  type ExclusionSignal,
  type ExclusionSource,
  NO_DECISIONS,
  REPORT_VERSION,
  type ReportClassification,
  type ReportSpan,
  type ReportSpineItem,
  type ReportTrack,
  type ReportV4,
  type SpineStatus,
  assembleReport,
  emptyTotals,
  spineZone,
} from "@storyteller/alignment-reports"
import {
  type AlignmentReportSummary,
  type Judgment,
  type ViewSpineItem,
} from "@storyteller/alignment-reports/schema"
import {
  type ManifestLike,
  trackNameFromHref,
  buildReportView as buildSharedReportView,
  fileName,
} from "@storyteller/alignment-reports/view"

import { type UUID } from "@/uuid"

import {
  type AlignmentReportEnvelopeSchemaV2,
  type AlignmentReportJobSchemaV2,
  type AlignmentReportPreviousSchemaV2,
  type AlignmentReportTrackSchemaV2,
  type AlignmentReportViewSchemaV2,
} from "./schemas/v2/alignmentReport"

export { fileName }

export {
  GAP_SECONDS,
  type ManifestLike,
  SENTENCE_WEIGHT,
  creditedSentences,
  gradeForScore,
  hasText,
  itemDecision,
  itemPending,
  mergeRanges,
  rangeSeconds,
  stem,
  summarizeReport,
  trackExcludedRanges,
  wouldAlign,
} from "@storyteller/alignment-reports/view"

export { NO_DECISIONS }

export type {
  AlignmentDecisions,
  AlignmentReportSummary,
  AudioExclusion,
  ChapterDecision,
  ExclusionSignal,
  ExclusionSource,
  Judgment,
  ReportClassification,
  ReportSpan,
  ReportSpineItem,
  ReportTrack,
  ReportV4,
  ViewSpineItem,
}

export type ViewTrack = z.infer<typeof AlignmentReportTrackSchemaV2>

export type BookAlignmentReportView = z.infer<
  typeof AlignmentReportViewSchemaV2
>

export type ReportJob = z.infer<typeof AlignmentReportJobSchemaV2>

export type PreviousReport = z.infer<typeof AlignmentReportPreviousSchemaV2>

export type AlignmentReportEnvelope = z.infer<
  typeof AlignmentReportEnvelopeSchemaV2
>

export interface AlignmentChapterOverride {
  judgment?: Judgment | null
  ignored?: boolean
}

export interface AlignmentAudioOverride {
  excluded?: boolean
  ignored?: boolean
}

export interface AlignmentOverrides {
  chapters?: Record<string, AlignmentChapterOverride>
  unalignedChapters?: Record<string, AlignmentChapterOverride>
  audioFiles?: Record<string, AlignmentAudioOverride>
}

export function chapterJudgment(
  override: AlignmentChapterOverride | undefined,
): Judgment | null {
  if (!override) return null
  if (override.judgment !== undefined) return override.judgment
  return override.ignored ? "excluded" : null
}

export function audioExcluded(
  override: AlignmentAudioOverride | undefined,
): boolean {
  return override?.excluded ?? override?.ignored ?? false
}

export function overridesToDecisions(
  overrides: AlignmentOverrides | null | undefined,
): AlignmentDecisions {
  const chapters = new Map<string, ChapterDecision>()
  for (const section of [overrides?.unalignedChapters, overrides?.chapters]) {
    for (const [href, override] of Object.entries(section ?? {})) {
      const judgment = chapterJudgment(override)
      if (judgment) chapters.set(href, judgment)
      else chapters.delete(href)
    }
  }
  const audio: AudioExclusion[] = []
  for (const [track, override] of Object.entries(overrides?.audioFiles ?? {})) {
    if (audioExcluded(override)) audio.push({ track, start: null, end: null })
  }
  return { chapters: Object.fromEntries(chapters), audio }
}

export interface AlignmentFacets {
  grades: Record<string, number>
  total: number
  muted: number
}

type LegacyContext = {
  prevSentence: string | null
  matchedSentence: string
  nextSentence: string | null
}

type LegacyAudioSpan = { filepath: string; start: number; end: number }

export type LegacyChapter = {
  href: string
  spineIndex?: number
  chunk?: number
  score?: number
  firstMatchedSentenceId: number
  lastMatchedSentenceId: number
  firstMatchedSentenceContext: LegacyContext
  lastMatchedSentenceContext: LegacyContext
  chapterSentenceCount: number
  alignedSentenceCount: number
  audioFiles: LegacyAudioSpan[]
}

export type LegacyStatus = SpineStatus | "is-nav" | "no-text"

export type LegacyUnalignedChapter = {
  href: string
  reason: LegacyStatus
  spineIndex?: number
  chapterSentenceCount?: number
  start?: string
  end?: string
}

export type LegacyAudioFile = {
  filepath: string
  duration?: number | null
  transcription?: { text: string } | null
}

export type LegacyReport = {
  chapters: LegacyChapter[]
  unalignedChapters?: LegacyUnalignedChapter[]
  audioFiles?: LegacyAudioFile[]
  unalignedAudioFiles?: LegacyAudioFile[]
}

export type ReportV3 = Omit<
  ReportV4,
  "version" | "autoExclude" | "spine" | "tracks" | "totals"
> & {
  version: 3
  spine: (Omit<ReportSpineItem, "status" | "classification" | "decision"> & {
    status: LegacyStatus
  })[]
  tracks: Omit<ReportTrack, "excluded">[]
  totals: Omit<ReportV4["totals"], "spine"> & {
    spine: Record<LegacyStatus, number>
  }
}

export type AnyReport = ReportV4 | ReportV3 | LegacyReport

export function isReportV4(report: AnyReport): report is ReportV4 {
  return (report as { version?: unknown }).version === REPORT_VERSION
}

export function isReportV3(report: AnyReport): report is ReportV3 {
  return (report as { version?: unknown }).version === 3
}

export function mechanicalClassification(
  source: ExclusionSource,
  index: number,
  length: number,
): ReportClassification {
  const signal = {
    source,
    value: source === "no-text" ? "" : source,
    verdict: "exclude" as const,
  }
  return {
    zone: spineZone(Math.max(index, 0), length),
    verdict: "exclude",
    decidedBy: signal,
    signals: [signal],
  }
}

function upgradeStatus(
  status: LegacyStatus,
  index: number,
  length: number,
): Pick<ReportSpineItem, "status" | "classification"> {
  if (status === "is-nav") {
    return {
      status: "excluded",
      classification: mechanicalClassification("nav", index, length),
    }
  }
  if (status === "no-text") {
    return {
      status: "excluded",
      classification: mechanicalClassification("no-text", index, length),
    }
  }
  return { status, classification: null }
}

export function upgradeReportV3(report: ReportV3): ReportV4 {
  const length = report.spine.length
  const spine: ReportSpineItem[] = report.spine.map((item) => ({
    ...item,
    ...upgradeStatus(item.status, item.index, length),
    decision: null,
  }))
  const tracks: ReportTrack[] = report.tracks.map((track) => ({
    ...track,
    excluded: [],
  }))
  const upgraded: ReportV4 = {
    ...report,
    version: REPORT_VERSION,
    autoExclude: false,
    spine,
    tracks,
    totals: emptyTotals(),
  }
  return { ...upgraded, totals: recountTotals(upgraded) }
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function legacyScore(chapter: LegacyChapter): number | null {
  if (typeof chapter.score === "number" && Number.isFinite(chapter.score)) {
    return round(Math.min(Math.max(chapter.score, 0), 100))
  }
  return null
}

type MergedLegacyChapter = {
  href: string
  spineIndex: number | null
  score: number | null
  scoreWeight: number
  sentenceCount: number
  alignedSentenceCount: number
  firstSentence: number
  lastSentence: number
  firstMatch: LegacyContext
  lastMatch: LegacyContext
  hulls: LegacyAudioSpan[]
}

function mergeLegacyChapters(chapters: LegacyChapter[]): MergedLegacyChapter[] {
  const merged: MergedLegacyChapter[] = []
  const byHref = new Map<string, MergedLegacyChapter>()

  for (const chapter of chapters) {
    const score = legacyScore(chapter)
    const existing = byHref.get(chapter.href)
    if (!existing) {
      const entry: MergedLegacyChapter = {
        href: chapter.href,
        spineIndex:
          typeof chapter.spineIndex === "number" ? chapter.spineIndex : null,
        score,
        scoreWeight: chapter.chapterSentenceCount,
        sentenceCount: chapter.chapterSentenceCount,
        alignedSentenceCount: chapter.alignedSentenceCount,
        firstSentence: chapter.firstMatchedSentenceId,
        lastSentence: chapter.lastMatchedSentenceId,
        firstMatch: chapter.firstMatchedSentenceContext,
        lastMatch: chapter.lastMatchedSentenceContext,
        hulls: [],
      }
      for (const span of chapter.audioFiles) mergeHull(entry.hulls, span)
      byHref.set(chapter.href, entry)
      merged.push(entry)
      continue
    }

    if (score !== null) {
      const weight = chapter.chapterSentenceCount || 1
      existing.score =
        existing.score === null
          ? score
          : (existing.score * existing.scoreWeight + score * weight) /
            (existing.scoreWeight + weight)
      existing.scoreWeight += weight
    }
    existing.sentenceCount += chapter.chapterSentenceCount
    existing.alignedSentenceCount += chapter.alignedSentenceCount
    if (chapter.alignedSentenceCount > 0) {
      existing.firstSentence = Math.min(
        existing.firstSentence,
        chapter.firstMatchedSentenceId,
      )
      existing.lastSentence = Math.max(
        existing.lastSentence,
        chapter.lastMatchedSentenceId,
      )
      existing.lastMatch = chapter.lastMatchedSentenceContext
    }
    for (const span of chapter.audioFiles) mergeHull(existing.hulls, span)
  }

  return merged
}

function mergeHull(hulls: LegacyAudioSpan[], span: LegacyAudioSpan) {
  if (!span.filepath) return
  const existing = hulls.find((hull) => hull.filepath === span.filepath)
  if (existing) {
    existing.start = Math.min(existing.start, span.start)
    existing.end = Math.max(existing.end, span.end)
  } else {
    hulls.push({ ...span })
  }
}

export function fromLegacyReport(report: LegacyReport): ReportV4 {
  const merged = mergeLegacyChapters(report.chapters)
  const aligner: ReportV4["aligner"] = report.chapters.some(
    (chapter) => "chunk" in chapter,
  )
    ? "ctc"
    : "classic"

  const durations = new Map<string, number>()
  const noteDuration = (name: string, duration: number | null | undefined) => {
    const known = durations.get(name) ?? 0
    if (typeof duration === "number" && duration > known) {
      durations.set(name, duration)
    } else if (!durations.has(name)) {
      durations.set(name, known)
    }
  }
  for (const file of report.audioFiles ?? []) {
    noteDuration(fileName(file.filepath), file.duration)
  }
  for (const file of report.unalignedAudioFiles ?? []) {
    noteDuration(fileName(file.filepath), file.duration)
  }
  for (const chapter of merged) {
    for (const hull of chapter.hulls) {
      noteDuration(fileName(hull.filepath), hull.end)
    }
  }

  const trackNames = [...durations.keys()].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  )
  const trackIndex = new Map(trackNames.map((name, index) => [name, index]))

  let offset = 0
  const tracks = trackNames.map((name, index) => {
    const duration = durations.get(name) ?? 0
    const track = { index, name, duration, offset, source: null }
    offset += duration
    return track
  })

  const spineByHref = new Map<
    string,
    Parameters<typeof assembleReport>[0]["spine"][number]
  >()
  const spans: ReportSpan[] = []
  let syntheticIndex = -1
  const indexFor = (spineIndex: number | null) => spineIndex ?? syntheticIndex--

  const legacyCounts = new Map<
    number,
    { matched: number; interpolated: number }
  >()
  const legacyScores = new Map<number, number>()

  for (const chapter of merged) {
    const index = indexFor(chapter.spineIndex)
    const matched = chapter.alignedSentenceCount > 0
    if (chapter.score !== null) legacyScores.set(index, round(chapter.score))
    spineByHref.set(chapter.href, {
      index,
      href: chapter.href,
      title: null,
      status: matched ? "aligned" : "not-found",
      classification: null,
      decision: null,
      sentenceCount: chapter.sentenceCount,
      firstMatch: matched ? chapter.firstMatch : null,
      lastMatch: matched ? chapter.lastMatch : null,
      preview: null,
    })

    if (!matched || chapter.sentenceCount === 0) {
      if (chapter.sentenceCount > 0) {
        spans.push({
          spine: index,
          firstSentence: 0,
          lastSentence: chapter.sentenceCount - 1,
          state: "unmatched",
          audio: null,
        })
      }
      continue
    }

    const first = Math.max(0, chapter.firstSentence)
    const last = Math.min(chapter.sentenceCount - 1, chapter.lastSentence)
    const run = last - first + 1

    if (first > 0) {
      spans.push({
        spine: index,
        firstSentence: 0,
        lastSentence: first - 1,
        state: "unmatched",
        audio: null,
      })
    }

    const hulls = chapter.hulls
      .filter((hull) => trackIndex.has(fileName(hull.filepath)))
      .toSorted(
        (a, b) =>
          (trackIndex.get(fileName(a.filepath)) ?? 0) -
          (trackIndex.get(fileName(b.filepath)) ?? 0),
      )
    const totalSeconds = hulls.reduce(
      (sum, hull) => sum + Math.max(hull.end - hull.start, 0),
      0,
    )

    let cursor = first
    for (const [i, hull] of hulls.entries()) {
      const share =
        i === hulls.length - 1
          ? last - cursor + 1
          : totalSeconds > 0
            ? Math.round((run * (hull.end - hull.start)) / totalSeconds)
            : Math.round(run / hulls.length)
      const count = Math.max(0, Math.min(share, last - cursor + 1))
      if (count === 0) continue
      spans.push({
        spine: index,
        firstSentence: cursor,
        lastSentence: cursor + count - 1,
        state: "aligned",
        audio: {
          track: trackIndex.get(fileName(hull.filepath)) ?? 0,
          start: hull.start,
          end: hull.end,
        },
        score: chapter.score,
      })
      cursor += count
    }

    if (hulls.length === 0) {
      spans.push({
        spine: index,
        firstSentence: first,
        lastSentence: last,
        state: "unmatched",
        audio: null,
      })
    }

    if (last < chapter.sentenceCount - 1) {
      spans.push({
        spine: index,
        firstSentence: last + 1,
        lastSentence: chapter.sentenceCount - 1,
        state: "unmatched",
        audio: null,
      })
    }

    if (hulls.length > 0) {
      const matchedCount = Math.min(chapter.alignedSentenceCount, run)
      legacyCounts.set(index, {
        matched: matchedCount,
        interpolated: run - matchedCount,
      })
    }
  }

  const unaligned = report.unalignedChapters ?? []
  const spineLength = report.chapters.length + unaligned.length
  for (const chapter of unaligned) {
    const sentences = chapter.chapterSentenceCount ?? 0
    const found = spineByHref.get(chapter.href)
    if (found) {
      found.sentenceCount += sentences
      continue
    }
    const index = indexFor(
      typeof chapter.spineIndex === "number" ? chapter.spineIndex : null,
    )
    spineByHref.set(chapter.href, {
      index,
      href: chapter.href,
      title: null,
      ...upgradeStatus(chapter.reason, index, spineLength),
      decision: null,
      sentenceCount: sentences,
      firstMatch: null,
      lastMatch: null,
      preview:
        chapter.reason === "not-found" && chapter.start
          ? chapter.start.replace(/\s+/g, " ").trim().slice(0, 160) || null
          : null,
    })
    if (sentences > 0) {
      spans.push({
        spine: index,
        firstSentence: 0,
        lastSentence: sentences - 1,
        state: "unmatched",
        audio: null,
      })
    }
  }

  const spine = [...spineByHref.values()]
  const assembled = assembleReport({
    aligner,
    autoExclude: false,
    spine,
    tracks,
    spans,
  })

  for (const item of assembled.spine) {
    const score = legacyScores.get(item.index)
    if (score !== undefined) item.score = score
    const counts = legacyCounts.get(item.index)
    if (!counts) continue
    item.matchedSentenceCount = counts.matched
    item.interpolatedSentenceCount = counts.interpolated
  }

  return { ...assembled, totals: recountTotals(assembled) }
}

function recountTotals(report: ReportV4): ReportV4["totals"] {
  const totals = emptyTotals()
  for (const item of report.spine) {
    totals.spine[item.status]++
    totals.sentences += item.sentenceCount
    totals.matchedSentences += item.matchedSentenceCount
    totals.interpolatedSentences += item.interpolatedSentenceCount
    totals.droppedSentences += item.droppedSentenceCount
  }
  totals.unmatchedSentences =
    totals.sentences -
    totals.matchedSentences -
    totals.interpolatedSentences -
    totals.droppedSentences
  for (const track of report.tracks) {
    totals.seconds += track.duration
    totals.matchedSeconds += track.matchedSeconds
    totals.interpolatedSeconds += track.interpolatedSeconds
    totals.looseSeconds += track.looseSeconds
    totals.tracks++
    if (track.matchedSeconds === 0 && track.interpolatedSeconds === 0) {
      totals.unalignedTracks++
    }
  }
  return totals
}

export function normalizeReport(report: AnyReport): ReportV4 {
  if (isReportV4(report)) return report
  if (isReportV3(report)) return upgradeReportV3(report)
  return fromLegacyReport(report)
}

export type PlaybackSources = {
  readaloud: ManifestLike | null
  original: boolean
}

export function audioHrefs(
  manifest: ManifestLike | null | undefined,
): Map<string, string> {
  const hrefs = new Map<string, string>()
  for (const link of [
    ...(manifest?.readingOrder ?? []),
    ...(manifest?.resources ?? []),
  ]) {
    if (!link.href || !link.type?.startsWith("audio/")) continue
    const name = trackNameFromHref(link.href)
    if (name && !hrefs.has(name)) hrefs.set(name, link.href)
  }
  return hrefs
}

export function buildReportView(
  args: Omit<Parameters<typeof buildSharedReportView>[0], "isPlayable"> & {
    playback: PlaybackSources
    bookUuid: UUID
    bookTitle: string | null
    reportUuid: UUID
    jobUuid: UUID | null
    job?: ReportJob | null
    createdAt: string
    latest: boolean
    previous?: PreviousReport | null
  },
): BookAlignmentReportView {
  const readaloudAudio = audioHrefs(args.playback.readaloud)
  const playbackOf = (track: Pick<ReportTrack, "name" | "source">) =>
    readaloudAudio.has(track.name)
      ? ("readaloud" as const)
      : args.playback.original && track.source
        ? ("original" as const)
        : null
  const view = buildSharedReportView({
    ...args,
    isPlayable: (track) => playbackOf(track) !== null,
  })
  return {
    ...view,
    audioSource: args.playback.readaloud
      ? "readaloud"
      : args.playback.original
        ? "original"
        : "none",
    tracks: view.tracks.map((track) => ({
      ...track,
      playback: playbackOf(track),
      readaloudHref: readaloudAudio.get(track.name) ?? null,
    })),
    bookUuid: args.bookUuid,
    bookTitle: args.bookTitle,
    reportUuid: args.reportUuid,
    jobUuid: args.jobUuid,
    job: args.job ?? null,
    createdAt: args.createdAt,
    latest: args.latest,
    previous: args.previous ?? null,
  }
}
