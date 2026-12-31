import contentDisposition from "content-disposition"

import { Epub } from "@storyteller/epub"
import { MediaType } from "@storyteller/media-types"

import { withHasPermission } from "@/auth/auth"
import { getBook, getBookUuid } from "@/database/books"
import { streamPartialFile } from "@/utils/streamPartialFile"

export const dynamic = "force-dynamic"

type Params = Promise<{
  bookId: string
}>

/**
 * @summary deprecated - Get the aligned EPUB file
 * @desc Supports HTTP range requests for pause-able downloads.
 */
export const GET = withHasPermission<Params>("bookDownload")(async (
  request,
  context,
) => {
  const { bookId } = await context.params
  const bookUuid = await getBookUuid(bookId)
  const book = await getBook(bookUuid, request.auth.user.id)
  if (!book?.readaloud?.filepath) {
    return Response.json(
      { message: `Could not find book with id ${bookId}` },
      { status: 404 },
    )
  }

  const filepath = book.readaloud.filepath
  using epub = await Epub.from(filepath)
  const title = await epub.getTitle()
  const normalizedTitle =
    title
      ?.normalize("NFD")
      .replaceAll(/\p{Diacritic}/gu, "")
      .replaceAll(/[^a-zA-Z0-9-_.~!#$&'()*+,/:;=?@[\] ]/gu, "") ?? bookUuid

  return await streamPartialFile(request, filepath, {
    "Content-Disposition": contentDisposition(`${title}.epub`, {
      fallback: `${normalizedTitle}.epub`,
    }),
    "Content-Type": MediaType.EPUB.mime,
  })
})
