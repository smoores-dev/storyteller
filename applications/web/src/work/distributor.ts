import { extname, join, resolve } from "node:path"
import { cwd } from "node:process"
import { MessageChannel } from "node:worker_threads"

import { AsyncMutex } from "@esfx/async-mutex"
import Piscina from "piscina"

import { filepathFolder, pathBelongsTo } from "@/assets/library/paths"
import { holdSuppression } from "@/assets/library/scanner/write-intent"
import { getReadaloudFilepath } from "@/assets/paths"
import {
  type BookRelationsUpdate,
  type BookUpdate,
  getBookOrThrow,
  updateBook,
} from "@/database/books"
import { getImportBackupIgnorePaths } from "@/database/importRules"
import {
  type DisplayJob,
  type Job,
  type JobUpdate,
  createJob,
  deleteJob,
  getActiveJobForBook,
  getBlockingJobForBook,
  getJob,
  getJobs,
  getNextJobPosition,
  nowTimestamp,
  reorderActiveJobs,
  updateJob,
} from "@/database/jobs"
import { getSettings } from "@/database/settings"
import { env } from "@/env"
import { queueJobNext } from "@/jobList"
import { ACTIVE_JOB_STATUSES } from "@/jobStatuses"
import { logger } from "@/logging"
import type { UUID } from "@/uuid"
import { runFileUpdateJob } from "@/writeToFiles/fileWriteDistributor"

import { resolveAlignLocale } from "./alignLanguage"
import { isBookLocked } from "./bookLock"
import type { JobStats } from "./jobStats"
import { type RunConfig, buildRunConfig } from "./runConfig"
import { getStartStage, stageStartIndex } from "./stages"
import { runTranscodeJob } from "./transcode"
import { type TranscodeJobConfig } from "./transcodeConfig"
import type processBook from "./worker"

export type RestartMode = false | "full" | "transcription" | "sync"

const MAX_CONCURRENT = 1
const WORKER_STOP_GRACE_MS = 30_000

export type ControlMessage = { type: "abort" }

export type AbortIntent = "cancel" | "pause" | "requeue"

try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("onnxruntime-node")
} catch (err) {
  logger.error({ msg: "Failed to import onnx-runtime", err })
}

/**
 * Next.js app directory seems to have a bug where, in production,
 * a single module can be imported multiple times (breaking the module
 * cache) if it's depended on by different modules that end up in different
 * bundled chunks.
 *
 * This results in multiple instances of the module level values in this
 * module, all of which rely on being singletons to work correctly.
 */
declare global {
  // variables declared with const/let cannot be added to the global scope
  /* eslint-disable no-var */
  var jobControllers: Map<UUID, AbortController> | undefined
  var jobAbortIntents: Map<UUID, AbortIntent> | undefined
  var alignmentPiscina: Piscina | undefined
  var jobQueueStarted: boolean | undefined
  /* eslint-enable no-var */
}

let controllers: Map<UUID, AbortController>
if (globalThis.jobControllers) {
  controllers = globalThis.jobControllers
} else {
  controllers = new Map()
  globalThis.jobControllers = controllers
}

let abortIntents: Map<UUID, AbortIntent>
if (globalThis.jobAbortIntents) {
  abortIntents = globalThis.jobAbortIntents
} else {
  abortIntents = new Map()
  globalThis.jobAbortIntents = abortIntents
}

const filename = join(cwd(), "work-dist", env.STORYTELLER_WORKER)

let alignmentPiscina: Piscina
if (globalThis.alignmentPiscina) {
  alignmentPiscina = globalThis.alignmentPiscina
} else {
  alignmentPiscina = new Piscina({
    filename,
    minThreads: 0,
    maxThreads: 1,
    idleTimeout: 30_000,
    // In dev, we don't bundle packages in the worker.
    // These flags allow us to import directly from the
    // source typescript files for our own packages (e.g. @storyteller/epub)
    ...(env.NODE_ENV === "development" && {
      env: {
        ...process.env,
        NODE_OPTIONS:
          "--disable-warning=ExperimentalWarning --experimental-transform-types",
      },
    }),
  })
  globalThis.alignmentPiscina = alignmentPiscina
}

const pumpMutex = new AsyncMutex()

export async function enqueueBookAlign(
  bookUuid: UUID,
  restart: RestartMode,
  overrides?: Partial<RunConfig>,
): Promise<DisplayJob> {
  const existing = await getActiveJobForBook(bookUuid, "book_align")
  if (existing) {
    return existing
  }

  const book = await getBookOrThrow(bookUuid)
  const settings = await getSettings()
  const config = buildRunConfig(settings, book.language ?? null, overrides)

  const currentStage = book.readaloud?.currentStage
  const effectiveRestart =
    restart === "sync" && stageStartIndex(currentStage) === 0 ? false : restart
  const startStage = getStartStage(effectiveRestart, currentStage)
  const position = await getNextJobPosition()

  const job = await createJob({
    type: "book_align",
    bookUuid,
    restart: effectiveRestart,
    config,
    position,
  })

  await updateJob(job.uuid, { stage: startStage })

  await updateBook(bookUuid, null, {
    readaloud: {
      status: "QUEUED",
      currentStage: startStage,
      queuePosition: position,
      restartPending: effectiveRestart || null,
    },
  })

  void pump()
  return job
}

export async function enqueueBookTranscode(
  bookUuid: UUID,
  config: TranscodeJobConfig,
): Promise<DisplayJob> {
  const existing = await getActiveJobForBook(bookUuid, "book_transcode")
  if (existing) {
    return existing
  }

  const position = await getNextJobPosition()
  const job = await createJob({
    type: "book_transcode",
    bookUuid,
    restart: false,
    config,
    position,
  })

  void pump()
  return job
}

async function claimNextJob(): Promise<
  { job: Job; resumed: boolean; signal: AbortSignal } | undefined
> {
  await pumpMutex.lock()
  try {
    if (controllers.size >= MAX_CONCURRENT) return undefined

    const jobs = await getJobs({ statuses: ["QUEUED", "RUNNING"] })
    const candidates = jobs.filter((job) => job.type === "book_update_files")
    if (globalThis.jobQueueStarted) {
      candidates.push(...jobs.filter((job) => job.type !== "book_update_files"))
    }
    let next: Job | undefined
    for (const candidate of candidates) {
      const interrupted = candidate.status === "RUNNING"
      if (!interrupted && (await getBlockingJobForBook(candidate))) continue
      if (isBookLocked(candidate.bookUuid)) continue
      next = candidate
      break
    }
    if (!next) return undefined

    const abortController = new AbortController()
    controllers.set(next.uuid, abortController)
    const job = await updateJob(next.uuid, {
      status: "RUNNING",
      startedAt: nowTimestamp(),
      error: null,
    })
    return {
      job,
      resumed: next.startedAt !== null,
      signal: abortController.signal,
    }
  } finally {
    pumpMutex.unlock()
  }
}

export async function pump(): Promise<void> {
  globalThis.jobQueueStarted = true
  await runNextJob()
}

globalThis.wakeJobQueue = () => {
  runNextJob().catch((err: unknown) => {
    logger.error({ msg: "Failed to start the next job", err })
  })
}

async function runNextJob(): Promise<void> {
  const claimed = await claimNextJob()
  if (!claimed) return

  const { job, resumed, signal } = claimed
  void runJob(job, resumed, signal).finally(() => {
    controllers.delete(job.uuid)
    abortIntents.delete(job.uuid)
    globalThis.wakeJobQueue?.()
  })
}

async function runJob(
  job: Job,
  resumed: boolean,
  signal: AbortSignal,
): Promise<void> {
  try {
    let stats: JobStats | undefined
    if (job.type === "book_update_files") {
      await runFileUpdateJob(job)
      await deleteJob(job.uuid)
      return
    } else if (job.type === "book_transcode") {
      await runTranscodeJob(job, signal)
    } else {
      stats = await runAlignJob(job, resumed, signal)
    }
    await updateJob(job.uuid, {
      status: "DONE",
      progress: 1,
      finishedAt: nowTimestamp(),
      stats,
    })
  } catch (err) {
    try {
      await recordUnfinishedJob(job, signal, err)
    } catch (recordError) {
      logger.error({
        msg: `Failed to record the outcome of job ${job.uuid}`,
        err: recordError,
      })
    }
  }
}

async function recordUnfinishedJob(
  job: Job,
  signal: AbortSignal,
  err: unknown,
): Promise<void> {
  const aborted =
    job.type !== "book_update_files" &&
    (signal.aborted || (err instanceof Error && err.name === "AbortError"))
  const intent = aborted ? (abortIntents.get(job.uuid) ?? "cancel") : null

  let update: JobUpdate
  if (intent) {
    logger.info(`Job ${job.uuid} (${job.type}) stopped by user: ${intent}`)
    update = {
      status:
        intent === "pause"
          ? "PAUSED"
          : intent === "requeue"
            ? "QUEUED"
            : "CANCELED",
      finishedAt: intent === "cancel" ? nowTimestamp() : null,
    }
  } else {
    logger.error({
      msg: `Job ${job.uuid} (${job.type}) failed for book ${job.bookUuid}`,
      err,
    })
    update = {
      status: "ERROR",
      finishedAt: nowTimestamp(),
      error: err instanceof Error ? err.message : String(err),
    }
  }

  if (job.type === "book_align" && job.bookUuid) {
    const { readaloud } = await getBookOrThrow(job.bookUuid)
    const stage = readaloud?.currentStage ?? "TRANSCRIBE_CHAPTERS"
    if (intent) update.stage = stage
    await updateBook(job.bookUuid, null, {
      readaloud: {
        status: !intent ? "ERROR" : intent === "requeue" ? "QUEUED" : "STOPPED",
        currentStage: stage,
        queuePosition:
          intent === "requeue"
            ? ((await getJob(job.uuid))?.position ?? job.position)
            : null,
        restartPending: null,
      },
    })
  }

  await updateJob(job.uuid, update)
}

async function runAlignJob(
  job: Job,
  resumed: boolean,
  signal: AbortSignal,
): Promise<JobStats | undefined> {
  const bookUuid = job.bookUuid
  if (!bookUuid) throw new Error("invalid job")

  const book = await getBookOrThrow(bookUuid)
  // We don't actually need it yet, but attempt to
  // resolve the locale to use for alignment so that
  // we can throw early if it's not usable
  await resolveAlignLocale(book, job.config)

  const filePaths = [
    book.ebook?.filepath,
    book.audiobook?.filepath,
    book.readaloud?.filepath,
  ]
    .filter((filepath) => filepath != undefined)
    .map((filepath) => resolve(filepath))

  const dirs = filePaths.filter((dir) => !extname(dir))
  const realFilePaths = filePaths.filter(
    (path) => !dirs.some((dir) => pathBelongsTo(dir, path)),
  )
  using suppression = holdSuppression([...dirs, ...realFilePaths])

  if (book.ebook?.filepath) {
    try {
      const settings = await getSettings()
      suppression.add(getReadaloudFilepath(book, settings))
    } catch (err) {
      logger.warn({
        msg: "Failed to predict readaloud filepath for suppression",
        bookUuid,
        err,
      })
    }
  }

  const excludePaths = await getImportBackupIgnorePaths()

  const { port1, port2 } = new MessageChannel()

  const terminate = new AbortController()
  let terminateTimer: NodeJS.Timeout | undefined
  signal.addEventListener(
    "abort",
    () => {
      port2.postMessage({ type: "abort" } satisfies ControlMessage)
      terminateTimer = setTimeout(() => {
        logger.warn(
          `Worker for job ${job.uuid} did not stop within ${WORKER_STOP_GRACE_MS}ms, terminating it`,
        )
        terminate.abort()
      }, WORKER_STOP_GRACE_MS)
    },
    { once: true },
  )

  port2.on(
    "message",
    async (message: {
      requestId: UUID
      update: BookUpdate | null
      relations: BookRelationsUpdate
    }) => {
      if (message.relations.readaloud?.filepath) {
        suppression.add(message.relations.readaloud.filepath)
      }

      const updated = await updateBook(
        bookUuid,
        message.update,
        message.relations,
      )

      const readaloud = message.relations.readaloud
      if (readaloud) {
        await updateJob(job.uuid, {
          stage: readaloud.currentStage,
          progress: readaloud.stageProgress,
        })
      }

      port2.postMessage({ requestId: message.requestId, book: updated })
    },
  )

  try {
    const stats = (await alignmentPiscina.run(
      {
        jobUuid: job.uuid,
        bookUuid,
        restart: resumed ? false : (job.restart ?? false),
        config: job.config,
        excludePaths,
        port: port1,
      } satisfies Parameters<typeof processBook>[0],
      { transferList: [port1] as never, signal: terminate.signal },
    )) as JobStats | undefined

    const finished = await getBookOrThrow(bookUuid)

    if (finished.readaloud?.status === "ERROR") {
      throw new Error(`failed during ${finished.readaloud.currentStage}`)
    }

    if (!finished.readaloud?.filepath) {
      throw new Error(
        `Processing completed for "${finished.title}" (${bookUuid}) but no aligned file was produced. This is likely a bug.`,
      )
    }

    const { scan } = await import("@/assets/library/scanner/scan")
    await scan({
      source: "readaloud-creation",
      request: {
        kind: "candidates",
        candidates: [
          {
            filepath: finished.readaloud.filepath,
            format: "readaloud",
            existingBook: finished,
            folder: filepathFolder(finished.readaloud.filepath),
          },
        ],
      },
      options: { concurrency: 1 },
      signal: AbortSignal.timeout(10000),
    })

    return stats
  } finally {
    clearTimeout(terminateTimer)
  }
}

export async function cancelJob(jobUuid: UUID): Promise<void> {
  const job = await getJob(jobUuid)
  if (!job) return

  const controller = controllers.get(jobUuid)
  if (controller) {
    abortIntents.set(jobUuid, "cancel")
    controller.abort()
    return
  }

  await updateJob(jobUuid, { status: "CANCELED", finishedAt: nowTimestamp() })
  if (job.bookUuid && job.type === "book_align") {
    await updateBook(job.bookUuid, null, {
      readaloud: {
        status: "STOPPED",
        currentStage: job.stage ?? "TRANSCRIBE_CHAPTERS",
        queuePosition: null,
        restartPending: null,
      },
    })
  }
  void pump()
}

export async function pauseJob(jobUuid: UUID): Promise<void> {
  const job = await getJob(jobUuid)
  if (!job) return

  const controller = controllers.get(jobUuid)
  if (controller) {
    abortIntents.set(jobUuid, "pause")
    controller.abort()
    return
  }

  if (job.status === "QUEUED") {
    await updateJob(jobUuid, { status: "PAUSED" })
  }
}

export async function resumeJob(jobUuid: UUID): Promise<void> {
  const job = await getJob(jobUuid)
  if (!job || job.status !== "PAUSED") return

  await updateJob(jobUuid, { status: "QUEUED", finishedAt: null })
  const active = await getJobs({ statuses: ACTIVE_JOB_STATUSES })
  const order = queueJobNext(active, jobUuid)
  await reorderActiveJobs(order)
  if (job.bookUuid && job.type === "book_align") {
    await updateBook(job.bookUuid, null, {
      readaloud: {
        status: "QUEUED",
        currentStage: job.stage ?? "TRANSCRIBE_CHAPTERS",
        queuePosition: order.indexOf(jobUuid),
      },
    })
  }
  void pump()
}

export async function reorderJobs(orderedUuids: UUID[]): Promise<void> {
  const active = await getJobs({ statuses: ACTIVE_JOB_STATUSES })
  await reorderActiveJobs(orderedUuids)

  const running = active.find((job) => job.status === "RUNNING")
  if (!running || running.type === "book_update_files") {
    void pump()
    return
  }

  const queued = new Set(
    active.filter((job) => job.status === "QUEUED").map((job) => job.uuid),
  )
  const ahead = orderedUuids.slice(0, orderedUuids.indexOf(running.uuid))
  if (!ahead.some((uuid) => queued.has(uuid))) return

  const controller = controllers.get(running.uuid)
  if (!controller) return

  abortIntents.set(running.uuid, "requeue")
  controller.abort()
}

export async function cancelProcessing(bookUuid: UUID): Promise<void> {
  const job = await getActiveJobForBook(bookUuid, "book_align")
  if (job) await cancelJob(job.uuid)
}
