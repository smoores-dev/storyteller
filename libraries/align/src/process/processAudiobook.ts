import { randomUUID } from "node:crypto"
import { mkdir, rm } from "node:fs/promises"
import { basename, dirname, extname, join, resolve } from "node:path"

import { AsyncSemaphore } from "@esfx/async-semaphore"
import { type Logger } from "pino"

import {
  type AttachedPic,
  AUDIO_ENCODERS,
  Audiobook,
  type TrackInfo,
  audioTypeForCodec,
  extractCoverArtData,
  getTrackMetadata,
  outputContainer,
  writeTrackMetadata,
} from "@storyteller/audiobooks"
import { scratchPath } from "@storyteller/fs"
import {
  type Timing,
  type TimingAggregator,
  createAggregator,
  createTiming,
} from "@storyteller/ghost-story"
import { MediaType } from "@storyteller/media-types"

import {
  assertCleanDecode,
  cutFile,
  getTrackDuration,
  getTrackInfo,
  isVbrMp3,
  probeAudioFile,
  selectCbrBitrate,
  stitchFiles,
  transcode,
} from "../common/ffmpeg.ts"

import { type AudioEncoding } from "./AudioEncoding.ts"
import { listAudiobookFiles } from "./audiobookFiles.ts"
import { type TranscodeChunk, planTranscodeChunks } from "./ranges.ts"

export interface ProcessOptions {
  encoding?: AudioEncoding | null | undefined
  parallelism?: number | null | undefined
  signal?: AbortSignal | null | undefined
  onProgress?: ((progress: number) => void) | null | undefined
  logger?: Logger | null | undefined
  outputSuffix?: string | null | undefined
  excludePaths?: string[] | null | undefined
  skipCopiedOutputs?: boolean | null | undefined
  recordedOutput?:
    | ((relativePath: string) => Promise<RecordedOutput | null>)
    | undefined
}

export interface RecordedOutput {
  encoding: AudioEncoding
  source: string | null
}

export type TranscodeOutcome = "copied" | "transcoded"

export interface ProcessedFile {
  relativePath: string
  source: string
  outcome: TranscodeOutcome
}

export interface ProcessResult {
  timing: TimingAggregator
  files: ProcessedFile[]
}

interface SourceFile {
  filename: string
  filepath: string
  encoding: AudioEncoding | null | undefined
  inTargetEncoding: boolean
  copied: boolean
}

/**
 * Transcodes every audio file in `input` into `output`, keeping the input's
 * relative directory structure. Tags, chapters, and cover art are copied
 * from each source onto its output.
 */
export async function processAudiobook(
  input: string,
  output: string,
  options: ProcessOptions,
): Promise<ProcessResult> {
  const timing = createAggregator()
  timing.setMetadata("codec", options.encoding?.codec ?? "unspecified")
  timing.setMetadata("bitrate", options.encoding?.bitrate ?? "unspecified")

  await mkdir(output, { recursive: true })

  const filenames = await listAudiobookFiles(input, {
    excludePaths: options.excludePaths,
  })
  options.logger?.debug(`Found ${filenames.length} files to process`)

  const controller = new AbortController()
  const signal = AbortSignal.any([
    ...(options.signal ? [options.signal] : []),
    controller.signal,
  ])

  const parallelism = options.parallelism ?? 1
  const semaphore = new AsyncSemaphore(parallelism)
  const perFileProgress = new Map<number, number>()

  const sources: SourceFile[] = await Promise.all(
    filenames.map(async (filename) => {
      await semaphore.wait()
      try {
        const current = await inspectSource(join(input, filename), options)
        const recorded = await options.recordedOutput?.(filename)
        const alreadyEncoded = recorded
          ? isSameEncoding(recorded.encoding, options.encoding)
          : current.inTargetEncoding

        if (alreadyEncoded || (!recorded?.source && current.inTargetEncoding)) {
          return { ...current, filename, copied: true }
        }

        const source = recorded?.source
          ? await inspectSource(recorded.source, options)
          : current
        return { ...source, filename, copied: false }
      } finally {
        semaphore.release()
      }
    }),
  )

  const files: ProcessedFile[] = []

  await Promise.all(
    sources
      .map(async (source, index) => {
        signal.throwIfAborted()

        const outputFilepath = join(
          output,
          transcodeOutputPath(
            source.filename,
            source.encoding,
            options.outputSuffix,
            source.filepath,
          ),
        )

        const fileTiming = createTiming()
        let outcome: TranscodeOutcome

        if (source.copied) {
          outcome = "copied"
          if (options.skipCopiedOutputs) {
            options.logger?.debug(
              `Already in the target encoding, skipping the copy: ${source.filename}`,
            )
          } else if (resolve(outputFilepath) === resolve(source.filepath)) {
            options.logger?.debug(
              `Already in the target encoding and the output is the source: ${source.filename}`,
            )
          } else {
            await fileTiming.timeAsync(
              `copy ${basename(source.filepath)}`,
              async () => {
                await mkdir(dirname(outputFilepath), { recursive: true })
                await transcode(
                  source.filepath,
                  outputFilepath,
                  null,
                  signal,
                  options.logger,
                )
              },
            )
          }
        } else {
          outcome = "transcoded"
          await transcodeFile(
            source.filepath,
            outputFilepath,
            source.inTargetEncoding ? null : source.encoding,
            options,
            signal,
            fileTiming,
            semaphore,
            filenames.length === 1,
          )
        }
        timing.add(fileTiming.summary())

        files[index] = {
          relativePath: source.filename,
          source: source.filepath,
          outcome,
        }
        options.logger?.debug(`${source.filename}: ${outcome}`)

        perFileProgress.set(index, 1)
        const updatedProgress =
          Array.from(perFileProgress.values()).reduce((acc, p) => acc + p) /
          filenames.length
        options.logger?.info(`Progress: ${Math.floor(updatedProgress * 100)}%`)
        options.onProgress?.(updatedProgress)
      })
      .map((p) =>
        p.catch((e: unknown) => {
          controller.abort(e)
          throw e
        }),
      ),
  )

  return { timing, files }
}

async function inspectSource(filepath: string, options: ProcessOptions) {
  const encoding = await resolveVbrEncoding(
    filepath,
    options.encoding,
    options.logger,
  )
  return {
    filepath,
    encoding,
    inTargetEncoding: await isAlreadyInTargetEncoding(
      filepath,
      encoding,
      options.logger,
    ),
  }
}

function effectiveBitrateTier(
  encoding: AudioEncoding | null | undefined,
): number | null {
  if (
    encoding?.codec === AUDIO_ENCODERS.mp3 ||
    encoding?.codec === AUDIO_ENCODERS.aac
  ) {
    return null
  }
  const match = /^\d+[kK]$/.exec(encoding?.bitrate ?? "")
  return match ? Number.parseInt(match[0], 10) * 1000 : null
}

export function isSameEncoding(
  a: AudioEncoding,
  b: AudioEncoding | null | undefined,
): boolean {
  if (!a.codec || !b?.codec) return false
  const codecType = audioTypeForCodec(a.codec)
  if (codecType === null || codecType !== audioTypeForCodec(b.codec)) {
    return false
  }
  const tier = (encoding: AudioEncoding) =>
    effectiveBitrateTier(encoding) ??
    (encoding.codec === AUDIO_ENCODERS.opus ? DEFAULT_OPUS_BITRATE_BPS : null)
  return tier(a) === tier(b)
}

const DEFAULT_OPUS_BITRATE_BPS = 32_000

function bitrateFitsTier(probedBitRate: number, tierBps: number): boolean {
  return probedBitRate <= tierBps * 1.25
}

async function isAlreadyInTargetEncoding(
  filepath: string,
  encoding: AudioEncoding | null | undefined,
  logger?: Logger | null,
): Promise<boolean> {
  const probe = await probeAudioFile(filepath, logger).catch(() => null)
  if (!probe) return false

  const sourceType = MediaType.fromPath(filepath)
  const targetType = outputContainer(encoding?.codec, sourceType)
  if (sourceType === null || targetType === null || sourceType !== targetType) {
    return false
  }

  if (encoding?.codec) {
    const sourceCodecType = audioTypeForCodec(probe.codec ?? "")
    const targetCodecType = audioTypeForCodec(encoding.codec)
    if (targetCodecType === null || targetCodecType !== sourceCodecType) {
      return false
    }
  }

  const targetBitrateBps = effectiveBitrateTier(encoding)
  if (targetBitrateBps !== null) {
    if (probe.bitRate === null) return false
    if (!bitrateFitsTier(probe.bitRate, targetBitrateBps)) return false
  }

  if (targetType === MediaType.MPEG_AUDIO && (await isVbrMp3(filepath))) {
    return false
  }

  return true
}

/**
 * Forces CBR MP3 onto variable-bitrate MP3 sources, at the nearest CBR tier
 * at or above the source's average bitrate.
 */
export async function resolveVbrEncoding(
  filepath: string,
  userEncoding: AudioEncoding | null | undefined,
  logger?: Logger | null,
): Promise<AudioEncoding | null | undefined> {
  if (userEncoding?.codec && userEncoding.codec !== AUDIO_ENCODERS.mp3) {
    return userEncoding
  }

  const sourceIsMp3 = MediaType.fromPath(filepath) === MediaType.MPEG_AUDIO

  if (!userEncoding?.codec && !sourceIsMp3) {
    return userEncoding
  }

  if (!userEncoding?.codec && !(await isVbrMp3(filepath))) {
    return userEncoding
  }

  const trackInfo = await getTrackInfo(filepath, logger ?? undefined)
  const targetBitrate = selectCbrBitrate(trackInfo.bitRate)

  logger?.info(
    `Forcing CBR MP3 for ${filepath} (avg ${trackInfo.bitRate}bps) at ${targetBitrate / 1000}k`,
  )

  return {
    codec: AUDIO_ENCODERS.mp3,
    bitrate: `${targetBitrate / 1000}k`,
  }
}

export function transcodeOutputPath(
  relativePath: string,
  encoding: AudioEncoding | null | undefined,
  outputSuffix?: string | null,
  sourceFilepath = relativePath,
): string {
  const target = outputContainer(
    encoding?.codec,
    MediaType.fromPath(sourceFilepath),
  )
  const stem = basename(relativePath, extname(relativePath))
  const extension = transcodeOutputExtension(target, sourceFilepath)
  return join(dirname(relativePath), `${stem}${outputSuffix ?? ""}${extension}`)
}

/**
 * mp4-family outputs are named .m4b, the container Apple's audio player
 * wants for chaptered audiobooks, and mp3 stays .mp3. Everything else keeps
 * its container's conventional extension.
 */
function transcodeOutputExtension(
  target: MediaType | null,
  sourcePath: string,
): string {
  if (target === MediaType.MP4_AUDIO) return ".m4b"
  return target?.extension ?? extname(sourcePath)
}

async function transcodeFile(
  filepath: string,
  outputFilepath: string,
  encoding: AudioEncoding | null | undefined,
  options: ProcessOptions,
  signal: AbortSignal,
  timing: Timing,
  semaphore: AsyncSemaphore | null,
  allowChunking: boolean,
): Promise<void> {
  const pureCopy =
    encoding?.codec == null &&
    MediaType.fromPath(filepath) === MediaType.fromPath(outputFilepath)

  await semaphore?.wait()
  try {
    signal.throwIfAborted()
    if (pureCopy) {
      await mkdir(dirname(outputFilepath), { recursive: true })
      await timing.timeAsync(`copy ${basename(filepath)}`, () =>
        transcode(filepath, outputFilepath, encoding, signal, options.logger),
      )
      return
    }

    if (allowChunking) {
      const parallelism = options.parallelism ?? 1
      using audiobook = await Audiobook.from(filepath)
      const duration = await audiobook.getDuration()
      const chunks = await planTranscodeChunks(
        filepath,
        duration,
        parallelism,
        signal,
        options.logger,
      )

      if (chunks.length > 1) {
        await transcodeInChunks(
          filepath,
          outputFilepath,
          encoding,
          chunks,
          parallelism,
          options,
          signal,
          timing,
        )
        return
      }
    }

    await transcodeWhole(
      filepath,
      outputFilepath,
      encoding,
      options,
      signal,
      timing,
    )
  } finally {
    semaphore?.release()
  }
}

async function transcodeWhole(
  filepath: string,
  outputFilepath: string,
  encoding: AudioEncoding | null | undefined,
  options: ProcessOptions,
  signal: AbortSignal,
  timing: Timing,
) {
  const trackInfo = await getTrackMetadata(filepath)
  const attachedPic = await readCoverArt(filepath, trackInfo)

  await mkdir(dirname(outputFilepath), { recursive: true })

  await timing.timeAsync(`transcode ${basename(filepath)}`, () =>
    transcode(filepath, outputFilepath, encoding, signal, options.logger),
  )
  await timing.timeAsync(`metadata ${basename(filepath)}`, () =>
    writeSourceMetadata(outputFilepath, trackInfo, attachedPic),
  )
}

async function transcodeInChunks(
  filepath: string,
  outputFilepath: string,
  encoding: AudioEncoding | null | undefined,
  chunks: TranscodeChunk[],
  parallelism: number,
  options: ProcessOptions,
  signal: AbortSignal,
  timing: Timing,
) {
  const trackInfo = await getTrackMetadata(filepath)
  const attachedPic = await readCoverArt(filepath, trackInfo)

  await using stack = new AsyncDisposableStack()
  const scratchDir = scratchPath(`storyteller-align-transcode-${randomUUID()}`)
  stack.defer(async () => {
    await rm(scratchDir, { recursive: true, force: true })
  })
  await mkdir(scratchDir, { recursive: true })

  const partExtension = extname(filepath)
  const jobs = chunks.map((chunk, index) => {
    const padded = index.toString().padStart(5, "0")
    return {
      ...chunk,
      cutFilepath: join(scratchDir, `cut-${padded}${partExtension}`),
      transcodedFilepath: join(
        scratchDir,
        `part-${padded}${extname(outputFilepath)}`,
      ),
    }
  })

  for (const job of jobs) {
    signal.throwIfAborted()
    await cutFile(
      filepath,
      job.cutFilepath,
      job.start,
      job.end,
      signal,
      options.logger,
    )
  }

  const chunkController = new AbortController()
  const chunkSignal = AbortSignal.any([signal, chunkController.signal])
  const semaphore = new AsyncSemaphore(parallelism)
  let completedChunks = 0

  await Promise.all(
    jobs.map(async (job, index) => {
      await semaphore.wait()
      try {
        chunkSignal.throwIfAborted()
        await timing.timeAsync(`chunk ${index}`, () =>
          transcode(
            job.cutFilepath,
            job.transcodedFilepath,
            encoding,
            chunkSignal,
            options.logger,
          ),
        )
        completedChunks += 1
        options.onProgress?.(completedChunks / chunks.length)
      } catch (error) {
        chunkController.abort(error)
        throw error
      } finally {
        semaphore.release()
      }
    }),
  )

  await mkdir(dirname(outputFilepath), { recursive: true })

  await timing.timeAsync("stitch", () =>
    stitchFiles(
      jobs.map((job) => job.transcodedFilepath),
      outputFilepath,
      filepath,
      signal,
      options.logger,
    ),
  )

  await timing.timeAsync("verify", () =>
    verifyTranscoded(filepath, outputFilepath, signal, options.logger),
  )

  await timing.timeAsync("metadata", () =>
    writeSourceMetadata(outputFilepath, trackInfo, attachedPic),
  )
}

/**
 * Writes the source's chapters, tags, and cover onto the output. The output's
 * own audio codec decides which container muxer ffmpeg accepts, so it is
 * probed from the output rather than taken from the source.
 */
async function writeSourceMetadata(
  outputFilepath: string,
  sourceInfo: TrackInfo,
  attachedPic: AttachedPic | undefined,
) {
  const outputInfo = await getTrackMetadata(outputFilepath)
  await writeTrackMetadata(
    outputFilepath,
    { ...outputInfo, chapters: sourceInfo.chapters },
    attachedPic,
  )
}

async function readCoverArt(
  filepath: string,
  trackInfo: TrackInfo,
): Promise<AttachedPic | undefined> {
  if (!trackInfo.attachedPicMeta) return undefined
  const data = await extractCoverArtData(filepath).catch(() => null)
  return data === null ? undefined : { ...trackInfo.attachedPicMeta, data }
}

/**
 * A stitched output must decode cleanly and run within 0.5% of the source's
 * duration. Chunk cuts snap to frames and stitch seams carry encoder
 * padding, so exact equality is not achievable.
 */
async function verifyTranscoded(
  sourceFilepath: string,
  outputFilepath: string,
  signal: AbortSignal,
  logger?: Logger | null,
) {
  const sourceDuration = await getTrackDuration(
    sourceFilepath,
    logger ?? undefined,
  )
  const outputDuration = await getTrackDuration(
    outputFilepath,
    logger ?? undefined,
  )
  const tolerance = Math.max(sourceDuration * 0.005, 0.5)

  if (Math.abs(outputDuration - sourceDuration) > tolerance) {
    throw new Error(
      `Stitched transcode of ${outputFilepath} runs ${outputDuration}s; the source runs ${sourceDuration}s (tolerance ${tolerance}s)`,
    )
  }

  await assertCleanDecode(outputFilepath, signal, logger)
}
