import { buildReportView as buildSharedReportView } from "@storyteller/alignment-reports/view"

import {
  type BookAlignmentReportView,
  type PreviousReport,
} from "./schema/alignmentReport.ts"

export {
  GAP_SECONDS,
  type ManifestLike,
  SENTENCE_WEIGHT,
  creditedSentences,
  fileName,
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
export {
  ALIGNMENT_GRADES,
  type AlignmentGrade,
  type AlignmentReportSummary,
} from "@storyteller/alignment-reports/schema"
export { NO_DECISIONS } from "@storyteller/alignment-reports"
export type { PreviousReport }

export function buildReportView(
  args: Parameters<typeof buildSharedReportView>[0] & {
    reportId: string
    bookTitle: string | null
    createdAt: string
    description?: string | null
    latest: boolean
    previous?: PreviousReport | null
  },
): BookAlignmentReportView {
  return {
    ...buildSharedReportView(args),
    reportId: args.reportId,
    bookTitle: args.bookTitle,
    createdAt: args.createdAt,
    description: args.description ?? null,
    latest: args.latest,
    previous: args.previous ?? null,
  }
}
