import { z } from "zod"

import {
  extractAndPersistAudioCover,
  extractAndPersistTextCover,
} from "@/assets/covers"
import { relocateAssetsIntoBook } from "@/assets/fs"
import { withHasPermission } from "@/auth/auth"
import { getBooks, updateBook } from "@/database/books"
import { uuidv4 } from "@/schemas/uuid"
import { BookUpdateRequestSchemaV2 } from "@/schemas/v2/book"
import { alignIfReady } from "@/work/autoAlign"
import { queueWritesToFiles } from "@/writeToFiles/queue"

const { shape } = BookUpdateRequestSchemaV2.in

const BodySchema = z.object({
  update: z.object({
    title: shape.title,
    subtitle: shape.subtitle,
    language: shape.language,
    description: shape.description,
    publicationDate: shape.publicationDate,
    releaseDate: shape.releaseDate,
  }),
  relations: z.object({
    creators: shape.creators,
    series: shape.series,
    collections: shape.collections,
    tags: shape.tags,
    status: z.object({ statusUuid: uuidv4 }).optional(),
  }),
  from: z.array(uuidv4),
})

export const POST = withHasPermission("bookCreate")(async (request) => {
  const json = (await request.json().catch(() => null)) as unknown
  const parsed = BodySchema.safeParse(json)
  if (!parsed.success) {
    return Response.json(
      { message: "Invalid request body", issues: parsed.error.issues },
      { status: 400 },
    )
  }

  const {
    update,
    relations: { status, ...relations },
    from,
  } = parsed.data

  const books = await getBooks(from, request.auth.user.id)

  if (books.length !== from.length) {
    return Response.json({ message: "Not found" }, { status: 404 })
  }

  if (books.length > 3) {
    return Response.json(
      { message: "Failed to merge books: more than three books specified" },
      { status: 405 },
    )
  }

  if (books.length < 2) {
    return Response.json(
      { message: "Failed to merge books: must specify at least two books" },
      { status: 405 },
    )
  }

  const counts = {
    readaloud: 0,
    ebook: 0,
    audiobook: 0,
  }

  for (const book of books) {
    if (book.ebook) counts.ebook++
    if (book.audiobook) counts.audiobook++
    if (book.readaloud) counts.readaloud++
  }

  if (counts.readaloud > 1 || counts.ebook > 1 || counts.audiobook > 1) {
    return Response.json(
      {
        message:
          "Failed to merge books: more than one of each book format specified",
      },
      { status: 405 },
    )
  }

  const [first, ...toMerge] = books
  let merged = await updateBook(
    // We already checked that the length is greater than one above
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    first!.uuid,
    update,
    {
      ...relations,
      ...(status && { status: { ...status, userId: request.auth.user.id } }),
      books: toMerge.map((b) => b.uuid),
    },
    request.auth.user.id,
  )

  merged = await relocateAssetsIntoBook(merged)

  const ebookPath = merged.ebook?.filepath ?? null
  const readaloudPath = merged.readaloud?.filepath ?? null
  const audiobookPath = merged.audiobook?.filepath ?? null

  await extractAndPersistTextCover(merged, ebookPath, readaloudPath)
  await extractAndPersistAudioCover(merged, audiobookPath, readaloudPath)

  await queueWritesToFiles(merged.uuid)

  if (!books.some((b) => !!b.ebook && !!b.audiobook)) {
    await alignIfReady(merged.uuid)
  }

  return Response.json(merged)
})
