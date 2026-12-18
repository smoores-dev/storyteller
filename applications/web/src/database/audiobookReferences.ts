import { sep } from "node:path"

import { toHref } from "@storyteller/align/process"
import { MediaType } from "@storyteller/media-types"

import { logger } from "@/logging"
import { type UUID } from "@/uuid"

import { db } from "./connection"

export type AudioFileRename = { from: string; to: string }

function decodeHref(href: string): string {
  try {
    return decodeURIComponent(href)
  } catch {
    return href
  }
}

export async function tryRenameAudiobookReferences(
  bookUuid: UUID,
  renames: AudioFileRename[],
): Promise<void> {
  const targets = new Map(
    renames
      .filter(({ from, to }) => from !== to)
      .map(({ from, to }) => [from.split(sep).join("/"), to]),
  )
  if (!targets.size) return

  function renameReference(reference: string): string | null {
    const hashIndex = reference.indexOf("#")
    const href = hashIndex === -1 ? reference : reference.slice(0, hashIndex)
    const fragment = hashIndex === -1 ? "" : reference.slice(hashIndex)
    const target = targets.get(decodeHref(href))
    return target === undefined ? null : `${toHref(target)}${fragment}`
  }

  try {
    await db.transaction().execute(async (tr) => {
      const positions = await tr
        .selectFrom("position")
        .select(["uuid", "locator"])
        .where("bookUuid", "=", bookUuid)
        .execute()
      for (const { uuid, locator } of positions) {
        const href = renameReference(locator.href)
        if (href === null) continue
        const type = MediaType.fromPath(decodeHref(href))?.mime ?? locator.type
        await tr
          .updateTable("position")
          .set({ locator: JSON.stringify({ ...locator, href, type }) })
          .where("uuid", "=", uuid)
          .execute()
      }

      const references = await tr
        .selectFrom("progressionReference")
        .innerJoin(
          "progression",
          "progression.uuid",
          "progressionReference.progressionUuid",
        )
        .select(["progressionReference.uuid", "progressionReference.value"])
        .where("progression.bookUuid", "=", bookUuid)
        .where("progression.format", "=", "audiobook")
        .execute()
      for (const { uuid, value } of references) {
        const renamed = renameReference(value)
        if (renamed === null) continue
        await tr
          .updateTable("progressionReference")
          .set({ value: renamed })
          .where("uuid", "=", uuid)
          .execute()
      }

      const history = await tr
        .selectFrom("progressionHistory")
        .select(["uuid", "mediaRef"])
        .where("bookUuid", "=", bookUuid)
        .where("mediaRef", "is not", null)
        .execute()
      for (const { uuid, mediaRef } of history) {
        const renamed = mediaRef === null ? null : renameReference(mediaRef)
        if (renamed === null) continue
        await tr
          .updateTable("progressionHistory")
          .set({ mediaRef: renamed })
          .where("uuid", "=", uuid)
          .execute()
      }
    })
  } catch (err) {
    logger.error({
      msg: `Failed to move saved positions to the renamed audio files of book ${bookUuid}`,
      err,
    })
  }
}
