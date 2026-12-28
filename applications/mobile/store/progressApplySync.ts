import { type ProgressionDocument } from "@storyteller/web/src/schemas/v3/progress"

import {
  getOverlayClipsForBook,
  type BookWithRelations,
} from "@/database/books"
import { getProgression } from "@/database/progressions"
import { applyBookPosition } from "@/database/positions"
import { type ProgressFormat } from "@/database/schema"
import { type ReadiumClip } from "@/modules/readium/src/Readium.types"
import { serverProgressApplied } from "@/store/actions"
import { type AppDispatch } from "@/store/appState"

import { progressDocumentToLocators } from "./progressApply"

export type ProgressApplyResult = "applied" | "stale" | "not-newer" | "unusable"

export async function applyProgressDocument(
  dispatch: AppDispatch,
  book: BookWithRelations,
  format: ProgressFormat,
  document: ProgressionDocument,
  expectedVersion: number,
): Promise<ProgressApplyResult> {
  let clips: ReadiumClip[] | null = null
  if (format === "readaloud") {
    try {
      clips = await getOverlayClipsForBook(book.uuid)
    } catch {
      clips = null
    }
  }

  const applied = progressDocumentToLocators(book, format, document, clips)
  if (!applied) return "unusable"
  const updatePosition = applied.updatePosition ?? true

  const record = await applyBookPosition({
    bookUuid: book.uuid,
    format,
    locator: applied.locator,
    modified: document.modified,
    expectedVersion,
    updatePosition,
  })
  if (!record) {
    const current = await getProgression(book.uuid, format)
    return current?.version === expectedVersion ? "not-newer" : "stale"
  }

  dispatch(
    serverProgressApplied({
      bookUuid: book.uuid,
      format,
      locator: applied.locator,
      ...(applied.readerLocator
        ? { readerLocator: applied.readerLocator }
        : {}),
      timestamp: Date.parse(document.modified),
      ...(applied.playback ? { playback: applied.playback } : {}),
      updatePosition,
    }),
  )
  return "applied"
}
