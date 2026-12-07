import {
  getAlignmentReportWithHistory,
  getJobForReport,
  previousReportSummary,
} from "@/alignmentReportHistory"
import {
  type AlignmentOverrides,
  buildReportView,
  normalizeReport,
} from "@/alignmentReportView"
import { withHasPermission } from "@/auth/auth"
import { getAlignmentDecisions } from "@/database/alignmentDecisions"
import {
  applyAlignmentOverrides,
  getAlignmentReportForBook,
} from "@/database/alignmentReports"
import { getBook } from "@/database/books"
import type { UUID } from "@/uuid"

export const dynamic = "force-dynamic"

type Params = Promise<{ bookId: string }>

/**
 * @description Get a book's enriched alignment report
 * @pathParams BookIdParamsSchemaV2
 * @response AlignmentReportViewSchemaV2
 * @auth bearer
 * @openapi
 */
export const GET = withHasPermission<Params>("bookProcess")(async (
  request,
  context,
) => {
  const { bookId } = await context.params
  const bookUuid = bookId as UUID
  const reportUuid = request.nextUrl.searchParams.get("reportUuid") as
    | UUID
    | undefined

  const [{ report, latest, previousRow }, book, decisions] = await Promise.all([
    getAlignmentReportWithHistory(bookUuid, reportUuid),
    getBook(bookUuid, request.auth.user.id),
    getAlignmentDecisions(bookUuid),
  ])
  const [job, previous] = await Promise.all([
    getJobForReport(report),
    previousReportSummary(previousRow),
  ])

  if (!report?.report) {
    return Response.json(
      { message: `No alignment report for book ${bookId}` },
      { status: 404 },
    )
  }

  if (!book) {
    return Response.json(
      { message: `Book ${bookId} not found` },
      { status: 404 },
    )
  }

  const view = buildReportView({
    report: normalizeReport(report.report),
    bookUuid,
    bookTitle: book.title,
    reportUuid: report.uuid,
    jobUuid: report.jobUuid,
    job,
    createdAt: report.createdAt,
    latest,
    playback: {
      readaloud:
        latest && book.readaloud && !book.readaloud.missing
          ? (book.readaloud.manifest ?? {})
          : null,
      original: !!book.audiobook && !book.audiobook.missing,
    },
    previous,
    decisions,
    ebookManifest: book.ebook?.manifest ?? null,
    audiobookDuration: book.audiobook?.duration ?? null,
  })

  return Response.json(view)
})

/**
 * @description Replace a book's chapter judgments and whole-track audio exclusions using the overrides shape. Kept for older clients, prefer the alignment-decisions endpoint.
 * @pathParams BookIdParamsSchemaV2
 * @request AlignmentOverridesSchemaV2
 * @auth bearer
 * @openapi
 */
export const PATCH = withHasPermission<Params>("bookProcess")(async (
  request,
  context,
) => {
  const { bookId } = await context.params
  const bookUuid = bookId as UUID

  const report = await getAlignmentReportForBook(bookUuid)
  if (!report) {
    return Response.json(
      { message: `No alignment report for book ${bookId}` },
      { status: 404 },
    )
  }

  const overrides = (await request.json()) as AlignmentOverrides
  await applyAlignmentOverrides(bookUuid, overrides)

  return Response.json({ ok: true })
})
