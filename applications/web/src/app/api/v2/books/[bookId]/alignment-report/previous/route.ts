import {
  getAlignmentReportWithHistory,
  previousReportSummary,
} from "@/alignmentReportHistory"
import { withHasPermission } from "@/auth/auth"
import type { UUID } from "@/uuid"

export const dynamic = "force-dynamic"

type Params = Promise<{ bookId: string }>

/**
 * @description Get the stored summary of the alignment report that came before the given one, or null
 * @pathParams BookIdParamsSchemaV2
 * @response AlignmentReportPreviousSchemaV2
 * @auth bearer
 * @openapi
 */
export const GET = withHasPermission<Params>("bookProcess")(async (
  request,
  context,
) => {
  const { bookId } = await context.params
  const reportUuid = request.nextUrl.searchParams.get("reportUuid") as
    | UUID
    | undefined

  const { report, previousRow } = await getAlignmentReportWithHistory(
    bookId as UUID,
    reportUuid,
  )

  if (!report) {
    return Response.json(
      { message: `No alignment report for book ${bookId}` },
      { status: 404 },
    )
  }

  return Response.json(await previousReportSummary(previousRow))
})
