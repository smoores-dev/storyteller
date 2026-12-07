import { z } from "zod"

import {
  ALIGNMENT_GRADES,
  ReportViewSchemaV2,
} from "@storyteller/alignment-reports/schema"

export * from "@storyteller/alignment-reports/schema"

export const AlignmentReportPreviousSchemaV2 = z.object({
  reportId: z.string(),
  createdAt: z.string(),
  hasReport: z.boolean().meta({
    description:
      "False once the report payload was pruned. Only the stored summary remains, so it can no longer be opened.",
  }),
  description: z.string().nullish().meta({
    description:
      "A short host-written line about how the report was made, shown after its date.",
  }),
  grade: z.enum(ALIGNMENT_GRADES),
  score: z.number().nullable(),
  confidence: z.number().nullable(),
  sentenceCoverage: z.number().nullable(),
  audioCoverage: z.number().nullable(),
  chapters: z.number().nullable(),
  failedChapters: z.number().nullable(),
  unalignedAudio: z.number().nullable(),
})

export const AlignmentReportViewSchemaV2 = ReportViewSchemaV2.extend({
  reportId: z.string(),
  bookTitle: z.string().nullable(),
  createdAt: z.string(),
  description: z.string().nullish().meta({
    description:
      "A short host-written line about how the report was made, shown after its date.",
  }),
  latest: z.boolean().meta({
    description: "Whether this is the newest report for the book.",
  }),
  previous: AlignmentReportPreviousSchemaV2.nullable().meta({
    description: "The stored summary of the report that came before this one.",
  }),
})

export type BookAlignmentReportView = z.infer<
  typeof AlignmentReportViewSchemaV2
>

export type PreviousReport = z.infer<typeof AlignmentReportPreviousSchemaV2>

export type {
  ExclusionSignal,
  ReportSpan,
} from "@storyteller/alignment-reports"
