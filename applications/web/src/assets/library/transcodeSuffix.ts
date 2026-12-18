import { rename } from "node:fs/promises"
import { basename, dirname, extname, join } from "node:path"

import { readEmissionsAudioHash } from "@storyteller/align/process"

import { exist } from "@/assets/fs"
import { getEmissionsFilepath } from "@/assets/paths"
import { tryRenameAudiobookReferences } from "@/database/audiobookReferences"
import { getBook } from "@/database/books"
import {
  getTranscodedFilesWithSuffix,
  updateTranscodedFilepath,
} from "@/database/transcodedFiles"
import { logger } from "@/logging"
import { type UUID } from "@/uuid"
import { moveAllEmissions } from "@/work/transcode"

export async function findBooksWithTranscodeSuffix(
  suffix: string,
): Promise<UUID[]> {
  const outputs = await getTranscodedFilesWithSuffix(suffix)
  return [...new Set(outputs.map(({ bookUuid }) => bookUuid))]
}

export async function renameTranscodeOutputs(
  bookUuid: UUID,
  fromSuffix: string,
  toSuffix: string,
): Promise<{ renamed: number; skipped: number }> {
  if (!fromSuffix || !toSuffix || fromSuffix === toSuffix) {
    return { renamed: 0, skipped: 0 }
  }

  const book = await getBook(bookUuid)
  if (!book) return { renamed: 0, skipped: 0 }
  const emissionsDir = getEmissionsFilepath(book)

  let renamed = 0
  let skipped = 0

  for (const {
    uuid,
    filepath: from,
    audiobookDir,
  } of await getTranscodedFilesWithSuffix(fromSuffix, bookUuid)) {
    const ext = extname(from)
    const stem = basename(from, ext).slice(0, -fromSuffix.length)
    const to = join(dirname(from), `${stem}${toSuffix}${ext}`)

    try {
      if (await exist(join(audiobookDir, to))) {
        logger.warn(
          `Not renaming ${join(audiobookDir, from)}: ${to} already exists`,
        )
        skipped += 1
        continue
      }

      await rename(join(audiobookDir, from), join(audiobookDir, to))
      await updateTranscodedFilepath(uuid, to)
      const audioHash = await readEmissionsAudioHash(emissionsDir, from)
      if (audioHash !== null) {
        await moveAllEmissions(emissionsDir, [
          {
            from: { audioFilename: from, audioHash },
            to: { audioFilename: to, audioHash },
          },
        ])
      }
      await tryRenameAudiobookReferences(bookUuid, [{ from, to }])
      renamed += 1
    } catch (err) {
      logger.error({
        msg: `Failed to rename ${join(audiobookDir, from)}`,
        err,
      })
      skipped += 1
    }
  }

  return { renamed, skipped }
}
