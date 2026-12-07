import z from "zod"

import {
  ALIGNMENT_GRADES,
  AlignmentReportSchemaV2,
  JudgmentSchemaV2,
  ReportViewSchemaV2,
  ViewTrackSchemaV2,
} from "@storyteller/alignment-reports/schema"

import { JOB_STATUSES } from "@/jobStatuses"
import { uuidv4 } from "@/schemas/uuid"
import { RunConfigSchema } from "@/work/runConfig"

export * from "@storyteller/alignment-reports/schema"

export const AlignmentReportJobSchemaV2 = z.object({
  uuid: uuidv4,
  status: z.enum(JOB_STATUSES),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  runSeconds: z.number().nullable().meta({
    description: "Wall clock time the job took, when it finished.",
  }),
  config: RunConfigSchema.pick({
    aligner: true,
    ctcEngine: true,
    ctcModel: true,
    transcriptionEngine: true,
    whisperModel: true,
    language: true,
    codec: true,
    bitrate: true,
    maxTrackLength: true,
  }).nullable(),
})

export const AlignmentReportPreviousSchemaV2 = z.object({
  reportUuid: uuidv4,
  createdAt: z.string(),
  hasReport: z.boolean().meta({
    description:
      "False once the report payload was pruned. Only the stored summary remains, so it can no longer be opened.",
  }),
  job: AlignmentReportJobSchemaV2.nullable(),
  grade: z.enum(ALIGNMENT_GRADES),
  score: z.number().nullable(),
  confidence: z.number().nullable(),
  sentenceCoverage: z.number().nullable(),
  audioCoverage: z.number().nullable(),
  chapters: z.number().nullable(),
  failedChapters: z.number().nullable(),
  unalignedAudio: z.number().nullable(),
})

export const AlignmentReportEnvelopeSchemaV2 = z.object({
  reportUuid: uuidv4,
  createdAt: z.string(),
  latest: z.boolean().meta({
    description: "Whether this is the newest report for the book.",
  }),
  previousUuid: uuidv4.nullable().meta({
    description: "The report that came before this one, if there is one.",
  }),
  job: AlignmentReportJobSchemaV2.nullable().meta({
    description: "The job that produced this report, when it still exists.",
  }),
  report: AlignmentReportSchemaV2,
})

export const AlignmentReportTrackSchemaV2 = ViewTrackSchemaV2.extend({
  playback: z.enum(["readaloud", "original"]).nullable().meta({
    description:
      "Where this track can be played from. The readaloud file holds the exact audio of the newest report but only tracks that were written into it, otherwise the original audiobook file when the report knows where the track came from, or null when neither is available.",
  }),
  readaloudHref: z.string().nullable().meta({
    description:
      "The track's href inside the readaloud file, when playback is readaloud.",
  }),
})

export const AlignmentReportViewSchemaV2 = ReportViewSchemaV2.extend({
  audioSource: z.enum(["readaloud", "original", "none"]).meta({
    description:
      "Where the report's audio can be played from. The readaloud file holds the exact tracks of the newest report, older reports fall back to the original audiobook files when the report knows where each track came from.",
  }),
  tracks: z.array(AlignmentReportTrackSchemaV2),
  bookUuid: uuidv4,
  bookTitle: z.string().nullable(),
  reportUuid: uuidv4,
  jobUuid: uuidv4.nullable(),
  job: AlignmentReportJobSchemaV2.nullable().meta({
    description: "The job that produced this report, when it still exists.",
  }),
  createdAt: z.string(),
  latest: z.boolean().meta({
    description: "Whether this is the newest report for the book.",
  }),
  previous: AlignmentReportPreviousSchemaV2.nullable().meta({
    description: "The stored summary of the report that came before this one.",
  }),
})

export const AlignmentChapterOverrideSchemaV2 = z.object({
  judgment: JudgmentSchemaV2.nullable().optional(),
  ignored: z.boolean().optional().meta({
    description: "Legacy flag, read as an excluded judgment.",
  }),
})

export const AlignmentAudioOverrideSchemaV2 = z.object({
  excluded: z.boolean().optional(),
  ignored: z.boolean().optional().meta({
    description: "Legacy flag, read as excluded.",
  }),
})

export const AlignmentOverridesSchemaV2 = z.object({
  chapters: z.record(z.string(), AlignmentChapterOverrideSchemaV2).optional(),
  unalignedChapters: z
    .record(z.string(), AlignmentChapterOverrideSchemaV2)
    .optional(),
  audioFiles: z.record(z.string(), AlignmentAudioOverrideSchemaV2).optional(),
})
