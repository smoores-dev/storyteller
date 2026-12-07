import { type PreviousReport, type ReportJob } from "@/alignmentReportView"
import {
  getAlignmentReportForBook,
  listAlignmentReportSummaries,
} from "@/database/alignmentReports"
import { type Job, getJob } from "@/database/jobs"
import type { UUID } from "@/uuid"
import { summarizeRunConfig } from "@/work/runConfig"

type ReportSummaryRow = Awaited<
  ReturnType<typeof listAlignmentReportSummaries>
>[number]

export function reportJob(job: Job | null): ReportJob | null {
  if (!job) return null
  const runSeconds = job.stats?.totalWallMs
    ? job.stats.totalWallMs / 1000
    : job.startedAt && job.finishedAt
      ? (new Date(job.finishedAt).getTime() -
          new Date(job.startedAt).getTime()) /
        1000
      : null
  return {
    uuid: job.uuid,
    status: job.status,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    runSeconds,
    config: summarizeRunConfig(job.config),
  }
}

export async function getAlignmentReportWithHistory(
  bookUuid: UUID,
  reportUuid?: UUID,
) {
  const [report, history] = await Promise.all([
    getAlignmentReportForBook(bookUuid, reportUuid),
    listAlignmentReportSummaries(bookUuid),
  ])
  const index = history.findIndex((row) => row.uuid === report?.uuid)
  return {
    report,
    latest: index === 0,
    previousRow: index >= 0 ? (history[index + 1] ?? null) : null,
  }
}

export async function getJobForReport(row: { jobUuid: UUID | null } | null) {
  return reportJob(row?.jobUuid ? await getJob(row.jobUuid) : null)
}

export async function previousReportSummary(
  row: ReportSummaryRow | null,
): Promise<PreviousReport | null> {
  if (!row) return null
  return {
    reportUuid: row.uuid,
    createdAt: row.createdAt,
    hasReport: row.hasReport === 1,
    job: await getJobForReport(row),
    grade: row.grade,
    score: row.score,
    confidence: row.confidence,
    sentenceCoverage: row.sentenceCoverage,
    audioCoverage: row.audioCoverage,
    chapters: row.chapters,
    failedChapters: row.failedChapters,
    unalignedAudio: row.unalignedAudio,
  }
}
