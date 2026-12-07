import {
  getAlignmentReportWithHistory,
  getJobForReport,
} from "@/alignmentReportHistory"
import {
  type AlignmentReportEnvelope,
  normalizeReport,
} from "@/alignmentReportView"
import { withHasPermission } from "@/auth/auth"
import type { UUID } from "@/uuid"

export const dynamic = "force-dynamic"

type Params = Promise<{ bookId: string }>

/**
 * @description Get one of a book's alignment reports as the aligner wrote it, upgraded to the current report version
 * @pathParams BookIdParamsSchemaV2
 * @response AlignmentReportEnvelopeSchemaV2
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

  const { report, latest, previousRow } = await getAlignmentReportWithHistory(
    bookUuid,
    reportUuid,
  )

  if (!report?.report) {
    return Response.json(
      { message: `No alignment report for book ${bookId}` },
      { status: 404 },
    )
  }

  const envelope: AlignmentReportEnvelope = {
    reportUuid: report.uuid,
    createdAt: report.createdAt,
    latest,
    previousUuid: previousRow?.uuid ?? null,
    job: await getJobForReport(report),
    report: normalizeReport(report.report),
  }

  return Response.json(envelope)
})
