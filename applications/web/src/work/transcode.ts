import { randomUUID } from "node:crypto"
import { cp, rename, rm } from "node:fs/promises"
import { basename, dirname, extname, join, relative } from "node:path"

import {
  type EmissionsAudio,
  hashAudioStream,
  isSameEncoding,
  listAudiobookFiles,
  moveEmissions,
  type ProcessedFile,
  processAudiobook,
  type RecordedOutput,
  readEmissionsAudioHash,
  transcodeOutputPath,
} from "@storyteller/align/process"
import { isHiddenFile, scratchPath } from "@storyteller/fs"

import { exist } from "@/assets/fs"
import { waitForScanLock } from "@/assets/library/scanner/state"
import { holdSuppression } from "@/assets/library/scanner/write-intent"
import { getEmissionsFilepath } from "@/assets/paths"
import { tryRenameAudiobookReferences } from "@/database/audiobookReferences"
import { getBook } from "@/database/books"
import {
  addIgnoreRule,
  getImportBackupIgnorePaths,
  removeImportBackupIgnoreRule,
  removeImportBackupIgnoreRulesForBook,
} from "@/database/importRules"
import { type Job, updateJob } from "@/database/jobs"
import {
  defaultMetadataFieldOverrides,
  resolveTranscodeSuffix,
} from "@/database/settingsTypes"
import {
  getTranscodedFiles,
  recordTranscodedFiles,
  type TranscodedFile,
  type TranscodedFileRecord,
} from "@/database/transcodedFiles"
import { logger } from "@/logging"
import type { UUID } from "@/uuid"

import {
  type TranscodeJobConfig,
  TranscodeJobConfigSchema,
} from "./transcodeConfig"

type DerivedFile = TranscodedFile & { sourceFilepath: string }

type EmissionsMove = { from: EmissionsAudio; to: EmissionsAudio }

type ReusableEmissions = {
  emissions: EmissionsAudio
  source: EmissionsAudio
}

type Placement = {
  original: string
  backup: string
  placed: string
  disposable: boolean
}

const RESCAN_TIMEOUT_MS = 600_000

export async function runTranscodeJob(
  job: Job,
  signal: AbortSignal,
): Promise<void> {
  const bookUuid = job.bookUuid
  if (!bookUuid) throw new Error("invalid job")

  const parsed = TranscodeJobConfigSchema.safeParse(job.config)
  if (!parsed.success) {
    throw new Error("invalid transcode job configuration")
  }
  const config = parsed.data
  if (config.strategy === "skip") return

  await waitForScanLock()

  const book = await getBook(bookUuid)
  if (!book) {
    logger.debug(
      `Skipping transcode job ${job.uuid}: book ${bookUuid} no longer exists`,
    )
    return
  }

  const audiobookDir = book.audiobook?.filepath
  const audiobookUuid = book.audiobook?.uuid
  if (!audiobookDir || !audiobookUuid) {
    throw new Error("Book has no audiobook to transcode")
  }

  const preexistingIgnorePaths = await getImportBackupIgnorePaths()

  using _suppression = holdSuppression([audiobookDir])

  function onProgress(progress: number) {
    updateJob(job.uuid, { progress }).catch((err: unknown) => {
      logger.debug({ msg: `Failed to update job ${job.uuid}`, err })
    })
  }

  if (config.strategy === "convert-alongside") {
    await transcodeAlongside({
      bookUuid,
      audiobookUuid,
      audiobookDir,
      emissionsDir: getEmissionsFilepath(book),
      suffix: resolveTranscodeSuffix(config.suffix),
      config,
      signal,
      onProgress,
    })
  } else {
    await transcodeInPlace({
      bookUuid,
      audiobookUuid,
      audiobookDir,
      config,
      preexistingIgnorePaths,
      signal,
      onProgress,
    })
  }

  await rescanAudiobook(bookUuid, signal)
}

export async function rescanAudiobook(
  bookUuid: UUID,
  signal: AbortSignal = AbortSignal.timeout(RESCAN_TIMEOUT_MS),
) {
  try {
    const book = await getBook(bookUuid)
    if (!book?.audiobook?.filepath) return

    const { scan } = await import("@/assets/library/scanner/scan")
    await scan({
      source: "transcode",
      request: {
        kind: "candidates",
        candidates: [
          {
            folder: book.audiobook.filepath,
            filepath: book.audiobook.filepath,
            format: "audiobook",
            existingBook: book,
          },
        ],
      },
      options: {
        metadataFieldOverrides: defaultMetadataFieldOverrides("skip"),
      },
      signal,
    })
  } catch (err) {
    logger.error({
      msg: `Failed to rescan the audiobook of ${bookUuid}`,
      err,
    })
  }
}

type SourceClassification = {
  originals: string[]
  outputs: DerivedFile[]
  untouched: string[]
}

function classifySources(
  sources: string[],
  transcodedFiles: Map<string, TranscodedFile>,
): SourceClassification {
  const listed = new Set(sources)
  const result: SourceClassification = {
    originals: [],
    outputs: [],
    untouched: [],
  }

  for (const relativePath of sources) {
    const transcoded = transcodedFiles.get(relativePath)
    const sourceFilepath = transcoded?.sourceFilepath
    if (!transcoded || !sourceFilepath || isHiddenFile(sourceFilepath)) {
      result.originals.push(relativePath)
    } else if (listed.has(sourceFilepath)) {
      result.outputs.push({ ...transcoded, sourceFilepath })
    } else {
      result.untouched.push(relativePath)
    }
  }

  return result
}

export async function moveAllEmissions(
  emissionsDir: string,
  moves: EmissionsMove[],
): Promise<void> {
  for (const { from, to } of moves) {
    try {
      await moveEmissions(emissionsDir, from, to)
    } catch (err) {
      logger.error({
        msg: `Failed to keep the emissions for ${from.audioFilename}`,
        err,
      })
    }
  }
}

async function findReusableEmissions(
  emissionsDir: string,
  sourceHashes: Map<string, string>,
  staleOutputs: DerivedFile[],
): Promise<ReusableEmissions[]> {
  const reusable = new Map<string, ReusableEmissions>()

  for (const [audioFilename, audioHash] of sourceHashes) {
    const source = { audioFilename, audioHash }
    if (
      (await readEmissionsAudioHash(emissionsDir, audioFilename)) === audioHash
    ) {
      reusable.set(audioFilename, { emissions: source, source })
    }
  }

  for (const {
    filepath,
    sourceFilepath,
    audioHash,
    sourceHash,
  } of staleOutputs) {
    if (
      reusable.has(sourceFilepath) ||
      audioHash === null ||
      sourceHash === null ||
      sourceHash !== sourceHashes.get(sourceFilepath) ||
      (await readEmissionsAudioHash(emissionsDir, filepath)) !== audioHash
    ) {
      continue
    }
    reusable.set(sourceFilepath, {
      emissions: { audioFilename: filepath, audioHash },
      source: { audioFilename: sourceFilepath, audioHash: sourceHash },
    })
  }

  return [...reusable.values()]
}

async function transcodeAlongside(opts: {
  bookUuid: UUID
  audiobookUuid: UUID
  audiobookDir: string
  emissionsDir: string
  suffix: string
  config: TranscodeJobConfig
  signal: AbortSignal
  onProgress: (progress: number) => void
}): Promise<void> {
  const {
    bookUuid,
    audiobookUuid,
    audiobookDir,
    emissionsDir,
    suffix,
    config,
    signal,
    onProgress,
  } = opts

  const ignorePaths = await getImportBackupIgnorePaths({
    exceptBookUuid: bookUuid,
  })
  const sources = await listAudiobookFiles(audiobookDir, {
    excludePaths: ignorePaths,
  })

  const classified = classifySources(
    sources,
    await getTranscodedFiles(audiobookUuid),
  )
  const { originals, untouched } = classified
  if (!originals.length) return

  const encoding = { codec: config.codec, bitrate: config.bitrate }

  function outputFor(original: string) {
    return transcodeOutputPath(original, encoding, suffix)
  }

  async function ignoreOriginals() {
    await removeImportBackupIgnoreRulesForBook(bookUuid)
    for (const original of originals) {
      await addIgnoreRule(join(audiobookDir, original), {
        source: "import-backup",
        bookUuid,
      })
    }
  }

  const finishedOutputs = new Set(
    classified.outputs
      .filter((output) => output.audioHash !== null)
      .map((output) => output.filepath),
  )
  const expectedOutputs = originals.map(outputFor)
  const outputsAlreadyCurrent =
    classified.outputs.length === expectedOutputs.length &&
    expectedOutputs.every((output) => finishedOutputs.has(output)) &&
    classified.outputs.every((output) => isSameEncoding(output, encoding))

  if (outputsAlreadyCurrent) {
    signal.throwIfAborted()
    await ignoreOriginals()
    return
  }

  const staleFiles: DerivedFile[] = []
  const replacedOutputs: string[] = []
  for (const output of classified.outputs) {
    if (await isUnmodifiedOutput(audiobookDir, output, signal)) {
      staleFiles.push(output)
    } else {
      replacedOutputs.push(output.filepath)
      originals.push(output.filepath)
    }
  }

  const staleOutputs = staleFiles.map((output) => output.filepath)
  const sourceHashes = new Map<string, string>()
  for (const original of originals) {
    sourceHashes.set(
      original,
      await hashAudioStream(join(audiobookDir, original), signal, logger),
    )
  }
  const reusableEmissions = await findReusableEmissions(
    emissionsDir,
    sourceHashes,
    staleFiles,
  )

  async function restoreEmissions() {
    const book = await getBook(bookUuid)
    if (!book) return
    await moveAllEmissions(
      getEmissionsFilepath(book),
      reusableEmissions
        .filter(({ emissions, source }) => emissions !== source)
        .map(({ emissions, source }) => ({ from: emissions, to: source })),
    )
  }

  const records = originals.map((original) => ({
    filepath: outputFor(original),
    sourceFilepath: original,
    audioHash: null,
    sourceHash: sourceHashes.get(original) ?? null,
    ...encoding,
  }))
  const outputs = records.map((record) => record.filepath)

  async function restoreReferences() {
    const restored = [...staleFiles, ...records].map(
      ({ filepath, sourceFilepath }) => ({
        from: filepath,
        to: sourceFilepath,
      }),
    )
    await tryRenameAudiobookReferences(bookUuid, restored)
  }

  async function assertOutputsAvailable() {
    for (const output of outputs) {
      if (staleOutputs.includes(output)) continue
      if (await exist(join(audiobookDir, output))) {
        throw new Error(
          `Cannot transcode to ${join(audiobookDir, output)}: a file that Storyteller did not create already exists there. Move it, or change the transcoded file suffix.`,
        )
      }
    }
  }
  await assertOutputsAvailable()

  const scratchDir = scratchPath(`storyteller-transcode-${randomUUID()}`)
  const staged = new Map<string, string>()
  let swapping = false

  try {
    await processAudiobook(audiobookDir, scratchDir, {
      encoding,
      parallelism: config.parallelism,
      outputSuffix: suffix,
      excludePaths: [
        ...ignorePaths,
        ...[...untouched, ...staleOutputs].map((filepath) =>
          join(audiobookDir, filepath),
        ),
      ],
      signal,
      onProgress,
      logger,
    })

    const finished: (Omit<(typeof records)[number], "audioHash"> & {
      audioHash: string
    })[] = []
    for (const record of records) {
      const transcoded = join(scratchDir, record.filepath)
      finished.push({
        ...record,
        audioHash: await hashAudioStream(transcoded, signal, logger),
      })
    }

    for (const output of outputs) {
      signal.throwIfAborted()
      const dest = join(audiobookDir, output)
      const tmp = partialPath(dest)
      staged.set(dest, tmp)
      await moveFile(join(scratchDir, output), tmp)
    }

    const book = await getBook(bookUuid)
    if (!book) return

    await assertOutputsAvailable()
    signal.throwIfAborted()
    swapping = true

    await recordTranscodedFiles(audiobookUuid, records, [
      ...staleOutputs,
      ...replacedOutputs,
    ])
    for (const [dest, tmp] of staged) {
      await rename(tmp, dest)
    }
    await ignoreOriginals()
    for (const staleOutput of staleOutputs) {
      if (outputs.includes(staleOutput)) continue
      await rm(join(audiobookDir, staleOutput), { force: true })
    }

    await recordTranscodedFiles(audiobookUuid, finished)

    await tryRenameAudiobookReferences(bookUuid, [
      ...staleFiles.map(({ filepath, sourceFilepath }) => ({
        from: filepath,
        to: outputFor(sourceFilepath),
      })),
      ...finished.map(({ filepath, sourceFilepath }) => ({
        from: sourceFilepath,
        to: filepath,
      })),
    ])

    await moveAllEmissions(
      getEmissionsFilepath(book),
      finished.flatMap(({ filepath, sourceFilepath, audioHash }) => {
        const match = reusableEmissions.find(
          ({ source }) => source.audioFilename === sourceFilepath,
        )
        if (!match) return []
        return [
          {
            from: match.emissions,
            to: { audioFilename: filepath, audioHash },
          },
        ]
      }),
    )
  } catch (err) {
    if (swapping) {
      await removeAlongsideOutputs(
        audiobookUuid,
        audiobookDir,
        outputs,
        originals,
      )
      await restoreEmissions()
      await restoreReferences()
    }
    throw err
  } finally {
    for (const tmp of staged.values()) {
      await rm(tmp, { force: true }).catch((err: unknown) => {
        logger.error({ msg: `Failed to remove ${tmp}`, err })
      })
    }
    await rm(scratchDir, { recursive: true, force: true }).catch(
      (err: unknown) => {
        logger.error({ msg: `Failed to remove ${scratchDir}`, err })
      },
    )
  }
}

async function isUnmodifiedOutput(
  audiobookDir: string,
  output: TranscodedFile,
  signal: AbortSignal,
): Promise<boolean> {
  if (output.audioHash === null) return true
  const hash = await hashAudioStream(
    join(audiobookDir, output.filepath),
    signal,
    logger,
  )
  return hash === output.audioHash
}

async function removeAlongsideOutputs(
  audiobookUuid: UUID,
  audiobookDir: string,
  outputs: string[],
  originals: string[],
): Promise<void> {
  for (const output of outputs) {
    await rm(join(audiobookDir, output), { force: true }).catch(
      (err: unknown) => {
        logger.error({
          msg: `Failed to remove transcode output ${output}`,
          err,
        })
      },
    )
  }

  await recordTranscodedFiles(audiobookUuid, [], outputs)

  for (const original of originals) {
    await removeImportBackupIgnoreRule(join(audiobookDir, original))
  }
}

async function transcodeInPlace(opts: {
  bookUuid: UUID
  audiobookUuid: UUID
  audiobookDir: string
  config: TranscodeJobConfig
  preexistingIgnorePaths: string[]
  signal: AbortSignal
  onProgress: (progress: number) => void
}): Promise<void> {
  const {
    bookUuid,
    audiobookUuid,
    audiobookDir,
    config,
    preexistingIgnorePaths,
    signal,
    onProgress,
  } = opts
  const encoding = { codec: config.codec, bitrate: config.bitrate }

  const transcodedFiles = await getTranscodedFiles(audiobookUuid)

  async function recordedOutput(
    relativePath: string,
  ): Promise<RecordedOutput | null> {
    const transcoded = transcodedFiles.get(relativePath)
    if (
      !transcoded?.audioHash ||
      !(await isUnmodifiedOutput(audiobookDir, transcoded, signal))
    ) {
      return null
    }

    const source =
      transcoded.sourceFilepath && join(audiobookDir, transcoded.sourceFilepath)
    return {
      encoding: transcoded,
      source: source && (await exist(source)) ? source : null,
    }
  }

  const scratchDir = scratchPath(`storyteller-transcode-${randomUUID()}`)
  try {
    const result = await processAudiobook(audiobookDir, scratchDir, {
      encoding,
      parallelism: config.parallelism,
      excludePaths: preexistingIgnorePaths,
      skipCopiedOutputs: true,
      recordedOutput,
      signal,
      onProgress,
      logger,
    })

    const book = await getBook(bookUuid)
    if (!book) return

    const { placements, emissionsMoves } = await placeTranscodedFiles({
      audiobookUuid,
      audiobookDir,
      scratchDir,
      files: result.files,
      encoding,
      keepBackups: config.strategy !== "replace",
      transcodedFiles,
      signal,
    })

    await moveAllEmissions(getEmissionsFilepath(book), emissionsMoves)
    await tryRenameAudiobookReferences(
      bookUuid,
      placements.map(({ original, placed }) => ({
        from: relative(audiobookDir, original),
        to: relative(audiobookDir, placed),
      })),
    )

    for (const { backup, disposable } of placements) {
      if (!disposable) continue
      await rm(backup, { force: true }).catch((err: unknown) => {
        logger.error({
          msg: `Failed to remove transcode backup ${backup}`,
          err,
        })
      })
    }
  } finally {
    await rm(scratchDir, { recursive: true, force: true })
  }
}

async function placeTranscodedFiles(opts: {
  audiobookUuid: UUID
  audiobookDir: string
  scratchDir: string
  files: ProcessedFile[]
  encoding: Pick<TranscodeJobConfig, "codec" | "bitrate">
  keepBackups: boolean
  transcodedFiles: Map<string, TranscodedFile>
  signal: AbortSignal
}): Promise<{ placements: Placement[]; emissionsMoves: EmissionsMove[] }> {
  const {
    audiobookUuid,
    audiobookDir,
    scratchDir,
    files,
    encoding,
    keepBackups,
    transcodedFiles,
    signal,
  } = opts

  const placements: Placement[] = []
  const records: TranscodedFileRecord[] = []
  const superseded: string[] = []
  const emissionsMoves: EmissionsMove[] = []

  try {
    for (const { relativePath, source, outcome } of files) {
      signal.throwIfAborted()

      if (outcome === "copied") continue

      const original = join(audiobookDir, relativePath)
      const regenerated =
        source === original ? undefined : transcodedFiles.get(relativePath)
      const backup = await availableBackupPath(original)
      const placedFilepath = transcodeOutputPath(
        relativePath,
        encoding,
        null,
        source,
      )
      const scratchOutput = join(scratchDir, placedFilepath)
      const placed = join(audiobookDir, placedFilepath)
      const disposable = !keepBackups || regenerated !== undefined

      const audioHash = await hashAudioStream(scratchOutput, signal, logger)
      const sourceHash = await hashAudioStream(source, signal, logger)
      if (!regenerated || regenerated.sourceHash === sourceHash) {
        emissionsMoves.push({
          from: {
            audioFilename: relativePath,
            audioHash: regenerated?.audioHash ?? sourceHash,
          },
          to: { audioFilename: placedFilepath, audioHash },
        })
      }

      superseded.push(relativePath)
      records.push({
        filepath: placedFilepath,
        sourceFilepath:
          regenerated?.sourceFilepath ??
          (keepBackups ? relative(audiobookDir, backup) : null),
        audioHash,
        sourceHash,
        ...encoding,
      })

      await rename(original, backup)
      placements.push({ original, backup, placed, disposable })

      await placeFile(scratchOutput, placed)
    }

    await recordTranscodedFiles(audiobookUuid, records, superseded)

    return { placements, emissionsMoves }
  } catch (err) {
    await rollbackPlacements(placements)
    throw err
  }
}

async function rollbackPlacements(placements: Placement[]): Promise<void> {
  for (const { original, backup, placed } of placements) {
    try {
      await rm(placed, { force: true })
    } catch (err) {
      logger.error({
        msg: `Failed to remove ${placed} while rolling back`,
        err,
      })
    }
    try {
      await rename(backup, original)
    } catch (err) {
      logger.error({
        msg: `Failed to restore ${original} while rolling back`,
        err,
      })
    }
  }
}

async function availableBackupPath(filepath: string): Promise<string> {
  const ext = extname(filepath)
  const stem = basename(filepath, ext)

  let candidate = join(dirname(filepath), `.${stem}_backup${ext}`)
  for (let n = 2; await exist(candidate); n++) {
    candidate = join(dirname(filepath), `.${stem}_backup_${n}${ext}`)
  }
  return candidate
}

function partialPath(dest: string): string {
  return `${dest}.part-${randomUUID()}`
}

async function moveFile(source: string, dest: string): Promise<void> {
  try {
    await rename(source, dest)
  } catch (err) {
    if (
      !(err instanceof Error) ||
      !("code" in err) ||
      !(err.code === "EXDEV")
    ) {
      throw err
    }
    await cp(source, dest)
  }
}

async function placeFile(source: string, dest: string): Promise<void> {
  const tmp = partialPath(dest)
  try {
    await moveFile(source, tmp)
    await rename(tmp, dest)
  } catch (err) {
    await rm(tmp, { force: true })
    throw err
  }
}
