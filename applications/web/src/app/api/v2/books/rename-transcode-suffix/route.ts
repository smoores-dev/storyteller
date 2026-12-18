import { z } from "zod"

import { findBooksWithTranscodeSuffix } from "@/assets/library/transcodeSuffix"
import { withHasPermission } from "@/auth/auth"
import { replaceTranscodeSuffix } from "@/database/jobs"
import { AudioTranscodeSuffixSchema } from "@/database/settingsTypes"
import { queueFileUpdate } from "@/writeToFiles/queue"

export const dynamic = "force-dynamic"

const SuffixSchema = AudioTranscodeSuffixSchema.min(1)

const BodySchema = z.object({
  fromSuffix: SuffixSchema,
  toSuffix: SuffixSchema,
})

export const POST = withHasPermission("bookProcess")(async (request) => {
  const json = (await request.json().catch(() => null)) as unknown
  const parsed = BodySchema.safeParse(json)

  if (!parsed.success) {
    return Response.json(
      { message: "Invalid request body", issues: parsed.error.issues },
      { status: 400 },
    )
  }

  const { fromSuffix, toSuffix } = parsed.data
  if (fromSuffix === toSuffix) return Response.json({ queued: 0 })

  const bookUuids = new Set([
    ...(await replaceTranscodeSuffix(fromSuffix, toSuffix)),
    ...(await findBooksWithTranscodeSuffix(fromSuffix)),
  ])
  for (const bookUuid of bookUuids) {
    await queueFileUpdate(bookUuid, {
      suffixRenames: [{ from: fromSuffix, to: toSuffix }],
    })
  }

  return Response.json({ queued: bookUuids.size })
})
