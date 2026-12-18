import { readFile, readdir, rm, stat, writeFile } from "node:fs/promises"
import { extname, join } from "node:path"

import { type Logger } from "pino"

import { isHiddenFile } from "@storyteller/fs"
import {
  type CtcDataType,
  type CtcEngine,
  type CtcModelVariant,
} from "@storyteller/ghost-story/constants"

import { hashAudioStream } from "../common/ffmpeg.ts"
import {
  type ListAudiobookFilesOptions,
  emissionFilestem,
  listAudiobookFiles,
} from "../process/audiobookFiles.ts"

import { replaceFile } from "./fs.ts"

export type EmissionsIdentity = {
  engine: CtcEngine
  model: CtcModelVariant
  dtype: CtcDataType
  chunkSeconds: number
  startOffsetSeconds: number
  endOffsetSeconds: number
  audioHash: string
}

export async function readEmissionsIdentity(
  filepath: string,
): Promise<Partial<EmissionsIdentity>> {
  try {
    const identity = JSON.parse(
      await readFile(filepath, { encoding: "utf-8" }),
    ) as Partial<EmissionsIdentity> | null
    return identity ?? {}
  } catch {
    return {}
  }
}

export async function readEmissionsAudioHash(
  emissionsDir: string,
  audioFilename: string,
): Promise<string | null> {
  const stem = join(emissionsDir, emissionFilestem(audioFilename))
  const { audioHash } = await readEmissionsIdentity(`${stem}.identity`)
  return audioHash ?? null
}

export type EmissionsAudio = {
  audioFilename: string
  audioHash: string
}

export async function moveEmissions(
  emissionsDir: string,
  from: EmissionsAudio,
  to: EmissionsAudio,
): Promise<void> {
  const fromStem = join(emissionsDir, emissionFilestem(from.audioFilename))
  const toStem = join(emissionsDir, emissionFilestem(to.audioFilename))
  const identity = await readEmissionsIdentity(`${fromStem}.identity`)
  if (identity.audioHash !== from.audioHash) return

  if (fromStem !== toStem) {
    await replaceFile(`${fromStem}.emissions`, `${toStem}.emissions`)
  }
  await writeFile(
    `${toStem}.identity`,
    JSON.stringify({ ...identity, audioHash: to.audioHash }),
    { encoding: "utf-8" },
  )
  if (fromStem !== toStem) {
    await rm(`${fromStem}.identity`, { force: true })
  }
}

export interface EmissionsMatchAudioOptions extends ListAudiobookFilesOptions {
  signal?: AbortSignal | null | undefined
  logger?: Logger | null | undefined
}

export async function emissionsMatchAudio(
  audiobookDir: string,
  emissionsDir: string,
  options: EmissionsMatchAudioOptions = {},
): Promise<boolean> {
  const filenames = await listAudiobookFiles(audiobookDir, options)
  const outputs = await readdir(emissionsDir, { recursive: true }).catch(
    () => [],
  )
  const emissions = outputs.filter(
    (filename) =>
      !isHiddenFile(filename) &&
      [".emissions", ".json"].includes(extname(filename)),
  )
  const stems = new Set(emissions.map(emissionFilestem))
  if (
    emissions.length !== filenames.length ||
    !filenames.every((filename) => stems.has(emissionFilestem(filename)))
  ) {
    return false
  }

  for (const filename of filenames) {
    options.signal?.throwIfAborted()

    const stem = join(emissionsDir, emissionFilestem(filename))
    const size = await stat(`${stem}.emissions`).then(
      (stats) => stats.size,
      () => 0,
    )
    const { audioHash } = await readEmissionsIdentity(`${stem}.identity`)
    if (size === 0 || !audioHash) return false

    const currentHash = await hashAudioStream(
      join(audiobookDir, filename),
      options.signal,
      options.logger,
    )
    if (currentHash !== audioHash) return false
  }

  return true
}
