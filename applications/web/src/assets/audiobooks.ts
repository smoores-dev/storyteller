import assert from "node:assert"
import { join } from "node:path"

import { listAudiobookFiles } from "@storyteller/align/process"
import { type AudiobookInputs } from "@storyteller/audiobooks"

import { getImportBackupIgnorePaths } from "@/database/importRules"

export async function getAudiobookTracks(
  directory: string,
): Promise<AudiobookInputs> {
  const files = await listAudiobookFiles(directory, {
    excludePaths: await getImportBackupIgnorePaths(),
  })

  const tracks = files.map((file) => join(directory, file))

  const [first, ...rest] = tracks
  assert(
    first,
    `Audiobook at ${directory} expected to have at least one audio file.`,
  )

  return [first, ...rest]
}
