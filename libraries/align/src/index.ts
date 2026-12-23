export {
  type ProcessOptions,
  type ProcessResult,
  type ProcessedFile,
  type TranscodeOutcome,
  processAudiobook,
  resolveVbrEncoding,
  transcodeOutputPath,
} from "./process/processAudiobook.ts"
export { type AudioEncoding } from "./process/AudioEncoding.ts"
export {
  type ListAudiobookFilesOptions,
  listAudiobookFiles,
} from "./process/audiobookFiles.ts"
export { type EmitOptions, emit } from "./emit/emit.ts"
export {
  type EmissionsMatchAudioOptions,
  emissionsMatchAudio,
} from "./emit/identity.ts"
export { markup } from "./markup/markup.ts"
export { ctcAlign } from "./align/ctc/align.ts"
export type { AlignOptions as CtcAlignOptions } from "./align/ctc/Aligner.ts"
export {
  type AudioChapter,
  DEFAULT_RANGE_BEHAVIOUR,
  type Hole,
  type HoleAnchor,
  LEGACY_RANGE_BEHAVIOUR,
  type RangeBehaviour,
  collapseRanges,
  planAudioChapters,
  rangeBehaviour,
} from "./align/holes.ts"
export { type RangeState } from "./align/getSentenceRanges.ts"
export {
  REPORT_VERSION,
  type ExcludedRange,
  type ReportChunkDebug,
  type ReportClassification,
  type ReportDebug,
  type ReportHole,
  type ReportSpan,
  type ReportSpineItem,
  type ReportTotals,
  type ReportTrack,
  type ReportTrackSource,
  type ReportV4,
  type SentenceContext,
  type SpanAudio,
  type SpanState,
  type SpanText,
  type SpineStatus,
  assembleReport,
  buildChapterSpans,
  emptyReport,
  emptyTotals,
  spanSeconds,
  spanSentences,
} from "./align/report-v4.ts"
export {
  CHAPTER_DECISIONS,
  EXCLUSION_RULES,
  EXCLUSION_SOURCES,
  EXCLUSION_VERDICTS,
  NO_DECISIONS,
  NO_EXCLUSIONS,
  SPINE_ZONES,
  type AlignmentDecisions,
  type AudioExclusion,
  type ChapterDecision,
  type ExclusionOptions,
  type ExclusionRule,
  type ExclusionSignal,
  type ExclusionSource,
  type ExclusionVerdict,
  type SpineClassification,
  type SpineZone,
  chapterAligned,
  classifySpine,
  excludedByRule,
  isMechanical,
  spineZone,
} from "./align/ctc/exclusions.ts"
export { snapshotCtcAlignment } from "./snapshot/ctc/snapshot.ts"
export { upgradeEpub } from "./upgradeEpub/upgradeEpub.ts"
