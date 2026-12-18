import { getBook } from "@/database/books"
import { getSetting } from "@/database/settings"
import { type UUID } from "@/uuid"

export async function alignIfReady(bookUuid: UUID): Promise<boolean> {
  if (!(await getSetting("autoAlign"))) return false

  const book = await getBook(bookUuid)
  if (
    !book ||
    !book.ebook ||
    book.ebook.missing ||
    !book.audiobook ||
    book.audiobook.missing ||
    !!book.readaloud
  ) {
    return false
  }

  const { enqueueBookAlign } = await import("./distributor")
  await enqueueBookAlign(bookUuid, false)
  return true
}
