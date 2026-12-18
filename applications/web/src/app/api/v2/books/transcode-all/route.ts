import { withHasPermission } from "@/auth/auth"
import { getBooks } from "@/database/books"
import { getActiveJobForBook } from "@/database/jobs"
import { enqueueBookTranscode } from "@/work/distributor"
import { buildTranscodeConfig } from "@/work/transcodeConfig"

export const dynamic = "force-dynamic"

/**
 * @summary Enqueue a transcode job for every audiobook in the library
 *
 * @desc Applies the current audio import settings (strategy, codec,
 *       bitrate, suffix, parallelism) to every book with a usable
 *       audiobook, using the global settings rather than per-import-rule
 *       overrides. Books that already have an active transcode job are
 *       skipped and counted in `skipped`; books with files already in the
 *       target encoding are not re-encoded by the job itself. When the
 *       strategy is "skip" or no codec is set, nothing is enqueued.
 */
export const POST = withHasPermission("bookProcess")(async (request) => {
  const config = await buildTranscodeConfig()

  let enqueued = 0
  let skipped = 0

  if (config) {
    const books = await getBooks(null, request.auth.user.id)

    for (const book of books) {
      if (!book.audiobook || book.audiobook.missing) continue

      const active = await getActiveJobForBook(book.uuid, "book_transcode")
      if (active) {
        skipped += 1
        continue
      }

      await enqueueBookTranscode(book.uuid, config)
      enqueued += 1
    }
  }

  return Response.json({ enqueued, skipped })
})
