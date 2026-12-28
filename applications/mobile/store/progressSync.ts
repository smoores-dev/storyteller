import { type ProgressionDocument } from "@storyteller/web/src/schemas/v3/progress"

import {
  type BookWithRelations,
  getBook,
  getOverlayClipsForBook,
  getPositionsForBook,
} from "@/database/books"
import {
  backfillProgression,
  confirmProgression,
  getProgression,
  getProgressions,
  type ProgressionRecord,
} from "@/database/progressions"
import { type ProgressFormat } from "@/database/schema"
import { logger } from "@/logger"
import { Storyteller } from "@/modules/readium"
import {
  type ReadiumClip,
  type ReadiumLocator,
} from "@/modules/readium/src/Readium.types"
import { type AppDispatch, type RootState } from "@/store/appState"
import { type UUID } from "@/uuid"

import { getProgressDevice } from "./progressDevice"
import { applyProgressDocument } from "./progressApplySync"
import {
  buildProgressDocument,
  type ProgressDocumentContext,
} from "./progressDocument"
import { getProgressSyncVersion, serverApi } from "./serverApi"

export type ProgressSyncContext = {
  dispatch: AppDispatch
  getState: () => RootState
}

type PendingUpload = {
  firstChangeAt: number | null
  debounceTimer: ReturnType<typeof setTimeout> | null
  retryTimer: ReturnType<typeof setTimeout> | null
  retryDelay: number
  inFlight: Promise<void> | null
  flushRequested: boolean
  authWait: boolean
}

const DEBOUNCE_MS = 5_000
const MAX_WAIT_MS = 60_000
const POLL_INTERVAL_MS = 10_000
const INITIAL_RETRY_MS = 1_000
const MAX_RETRY_MS = 180_000

const pendingUploads = new Map<string, PendingUpload>()
const attemptedVersions = new Map<string, number>()
const terminalVersions = new Map<string, number>()
const fetchedRecords = new Set<string>()
const failedFetches = new Set<string>()
const lastConfirmedFetch = new Map<string, number>()

function progressKey(bookUuid: UUID, format: ProgressFormat) {
  return `${bookUuid}:${format}`
}

function getPending(key: string): PendingUpload {
  let pending = pendingUploads.get(key)
  if (!pending) {
    pending = {
      firstChangeAt: null,
      debounceTimer: null,
      retryTimer: null,
      retryDelay: 0,
      inFlight: null,
      flushRequested: false,
      authWait: false,
    }
    pendingUploads.set(key, pending)
  }
  return pending
}

function clearScheduled(pending: PendingUpload) {
  if (pending.debounceTimer !== null) clearTimeout(pending.debounceTimer)
  if (pending.retryTimer !== null) clearTimeout(pending.retryTimer)
  pending.debounceTimer = null
  pending.retryTimer = null
}

function clearPending(pending: PendingUpload) {
  clearScheduled(pending)
  pending.firstChangeAt = null
  pending.retryDelay = 0
  pending.flushRequested = false
}

function errorStatus(error: unknown): number {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return 0
  }
  return typeof error.status === "number" ? error.status : 0
}

function isDownloaded(book: BookWithRelations, format: ProgressFormat) {
  return book[format]?.downloadStatus === "DOWNLOADED"
}

async function getV3Book(
  context: ProgressSyncContext,
  bookUuid: UUID,
  format: ProgressFormat,
) {
  const book = await getBook(bookUuid)
  if (!book?.serverUuid) return null
  if (!isDownloaded(book, format)) return null

  const version = await getProgressSyncVersion(
    context.dispatch,
    book.serverUuid,
  )
  if (version !== "v3") return null

  return { book, serverUuid: book.serverUuid }
}

async function makeProgressDocument(
  context: ProgressSyncContext,
  book: BookWithRelations,
  record: ProgressionRecord,
): Promise<ProgressionDocument | null> {
  const state = context.getState()
  const isCurrent =
    state.bookshelf.currentlyPlayingBookUuid === book.uuid &&
    state.bookshelf.currentlyPlayingFormat === record.format
  const readerOpen = isCurrent && state.bookshelf.readerOpen

  let positions: ReadiumLocator[] | null = null
  if (record.format !== "audiobook") {
    positions = await getPositionsForBook(book.uuid, record.format)
  }

  let clip: ReadiumClip | null = null
  let clips: ReadiumClip[] | null = null
  if (record.format === "readaloud") {
    clips = await getOverlayClipsForBook(book.uuid)
    try {
      clip = await Storyteller.getClip(book.uuid, record.locator)
    } catch {
      clip = null
    }
    if (!clip && isCurrent) {
      try {
        clip = await Storyteller.getCurrentClip()
      } catch {
        clip = null
      }
    }
  }

  const playback =
    isCurrent && state.bookshelf.currentTrack
      ? {
          track: state.bookshelf.currentTrack,
          position: state.bookshelf.position,
        }
      : null

  const documentContext: ProgressDocumentContext = {
    readerOpen,
    playing: isCurrent && state.bookshelf.isPlaying,
    readerLocator: readerOpen
      ? (state.bookshelf.readerLocator ?? record.locator)
      : null,
    clip,
    clips,
    positions,
    playback,
  }

  try {
    const device = await getProgressDevice()
    return buildProgressDocument(record, book, device, documentContext)
  } catch (error) {
    logger.debug(`Failed to build progress document`)
    logger.debug(error)
    return null
  }
}

export async function fetchProgressV3(
  context: ProgressSyncContext,
  bookUuid: UUID,
  format: ProgressFormat,
  { forceCapability = false }: { forceCapability?: boolean } = {},
): Promise<ProgressionDocument | null> {
  const book = await getBook(bookUuid)
  if (!book?.serverUuid) return null

  const key = progressKey(bookUuid, format)
  if (getPending(key).authWait) return null

  const version = await getProgressSyncVersion(
    context.dispatch,
    book.serverUuid,
    { force: forceCapability },
  )
  if (version !== "v3") {
    fetchedRecords.delete(key)
    failedFetches.delete(key)
    lastConfirmedFetch.set(key, Date.now())
    return null
  }
  const previous = await getProgression(bookUuid, format)
  const expectedVersion = previous?.version ?? 0
  try {
    const document = await context
      .dispatch(
        serverApi.endpoints.getProgressV3.initiate(
          { bookUuid, serverUuid: book.serverUuid, format },
          { forceRefetch: true, subscribe: false },
        ),
      )
      .unwrap()
    const applyResult = await applyProgressDocument(
      context.dispatch,
      book,
      format,
      document,
      expectedVersion,
    )
    if (applyResult === "stale") {
      fetchedRecords.delete(key)
      failedFetches.add(key)
      return null
    }
    fetchedRecords.add(key)
    failedFetches.delete(key)
    return document
  } catch (error) {
    const status = errorStatus(error)
    if (status === 401) getPending(key).authWait = true
    if (status === 404) {
      fetchedRecords.add(key)
      failedFetches.delete(key)
    } else {
      fetchedRecords.delete(key)
      failedFetches.add(key)
      logger.debug(`Failed to fetch v3 progress`)
      logger.debug(error)
    }
    return null
  } finally {
    lastConfirmedFetch.set(key, Date.now())
  }
}

function scheduleRetry(
  context: ProgressSyncContext,
  key: string,
  initialDelay = INITIAL_RETRY_MS,
) {
  const pending = getPending(key)
  if (pending.authWait) return
  pending.flushRequested = false

  const delay = pending.retryDelay || initialDelay
  pending.retryDelay = Math.min(delay * 2, MAX_RETRY_MS)
  if (pending.retryTimer) clearTimeout(pending.retryTimer)
  pending.retryTimer = setTimeout(() => {
    void runUpload(context, key)
  }, delay)
}

async function runUpload(
  context: ProgressSyncContext,
  key: string,
): Promise<void> {
  const pending = getPending(key)
  if (pending.authWait) return
  if (pending.inFlight) {
    pending.flushRequested = true
    return await pending.inFlight
  }

  clearScheduled(pending)
  const request = (async () => {
    try {
      const separator = key.lastIndexOf(":")
      const bookUuid = key.slice(0, separator) as UUID
      const format = key.slice(separator + 1) as ProgressFormat
      await uploadProgressV3(context, bookUuid, format)
    } catch (error) {
      logger.debug(`Failed to sync v3 progress`)
      logger.debug(error)
      scheduleRetry(context, key)
    }
  })()

  pending.inFlight = request
  try {
    await request
  } finally {
    if (pending.inFlight === request) pending.inFlight = null
    if (pending.flushRequested) {
      pending.flushRequested = false
      void runUpload(context, key)
    }
  }
}

export async function uploadProgressV3(
  context: ProgressSyncContext,
  bookUuid: UUID,
  format: ProgressFormat,
): Promise<void> {
  const key = progressKey(bookUuid, format)
  const pending = getPending(key)
  if (pending.authWait) return

  const v3Book = await getV3Book(context, bookUuid, format)
  if (!v3Book) return

  const existing = await getProgression(bookUuid, format)
  let record = existing ?? (await backfillProgression(bookUuid, format))
  if (!record || record.state !== "unconfirmed") return
  if (terminalVersions.get(key) === record.version) return

  if (!fetchedRecords.has(key)) {
    await fetchProgressV3(context, bookUuid, format)
    if (pending.authWait) return
    if (failedFetches.has(key)) {
      scheduleRetry(context, key)
      return
    }
    if (!fetchedRecords.has(key)) return

    const fetchedRecord = await getProgression(bookUuid, format)
    if (
      !fetchedRecord ||
      fetchedRecord.version !== record.version ||
      fetchedRecord.state !== "unconfirmed"
    ) {
      return
    }
    record = fetchedRecord
  }

  const document = await makeProgressDocument(context, v3Book.book, record)
  if (!document) return

  const current = await getProgression(bookUuid, format)
  if (
    !current ||
    current.version !== record.version ||
    current.state !== "unconfirmed"
  ) {
    return
  }

  attemptedVersions.set(key, record.version)
  try {
    await context
      .dispatch(
        serverApi.endpoints.updateProgressV3.initiate(
          {
            bookUuid,
            serverUuid: v3Book.serverUuid,
            format,
            document,
          },
          { track: false },
        ),
      )
      .unwrap()

    const confirmed = await confirmProgression(bookUuid, format, record.version)
    if (confirmed?.version === record.version) clearPending(pending)
  } catch (error) {
    const status = errorStatus(error)
    if (status === 409) {
      await fetchProgressV3(context, bookUuid, format)
      if (failedFetches.has(key)) {
        scheduleRetry(context, key, 5_000)
        return
      }
      const latest = await getProgression(bookUuid, format)
      if (
        latest?.state === "unconfirmed" &&
        latest.version === record.version
      ) {
        scheduleRetry(context, key, 5_000)
      }
      return
    }

    if (status === 401) {
      pending.authWait = true
      clearScheduled(pending)
      return
    }

    if (status === 400 || status === 403 || status === 404) {
      if (status === 404) {
        await getProgressSyncVersion(context.dispatch, v3Book.serverUuid, {
          force: true,
        })
      }
      terminalVersions.set(key, record.version)
      const latest = await getProgression(bookUuid, format)
      if (!latest || latest.version === record.version) clearPending(pending)
      logger.debug(`Stopped retrying v3 progress version`)
      logger.debug({ bookUuid, format, version: record.version, status })
      return
    }

    scheduleRetry(context, key)
  }
}

export function scheduleProgressUpload(
  context: ProgressSyncContext,
  bookUuid: UUID,
  format: ProgressFormat,
  { immediate = false }: { immediate?: boolean } = {},
) {
  const key = progressKey(bookUuid, format)
  const pending = getPending(key)

  if (immediate) {
    clearScheduled(pending)
    void runUpload(context, key)
    return
  }

  if (pending.retryTimer) clearTimeout(pending.retryTimer)
  pending.retryTimer = null
  pending.retryDelay = 0
  if (pending.firstChangeAt === null) pending.firstChangeAt = Date.now()
  if (pending.debounceTimer) clearTimeout(pending.debounceTimer)

  const elapsed = Date.now() - pending.firstChangeAt
  const delay = Math.min(DEBOUNCE_MS, Math.max(0, MAX_WAIT_MS - elapsed))
  pending.debounceTimer = setTimeout(() => {
    void runUpload(context, key)
  }, delay)
}

export function flushProgressUpload(
  context: ProgressSyncContext,
  bookUuid: UUID,
  format: ProgressFormat,
) {
  scheduleProgressUpload(context, bookUuid, format, { immediate: true })
}

export async function syncProgressV3(
  context: ProgressSyncContext,
  {
    startup = false,
    flushAll = false,
  }: { startup?: boolean; flushAll?: boolean } = {},
): Promise<void> {
  const records = await getProgressions()
  if (startup || flushAll) {
    for (const record of records) {
      if (record.state === "unconfirmed") {
        await runUpload(context, progressKey(record.bookUuid, record.format))
      }
    }
  }

  const state = context.getState()
  const bookUuid = state.bookshelf.currentlyPlayingBookUuid
  const format = state.bookshelf.currentlyPlayingFormat
  if (!bookUuid || !format) return

  const key = progressKey(bookUuid, format)
  const record = await getProgression(bookUuid, format)
  if (record?.state !== "confirmed") return
  if (Date.now() - (lastConfirmedFetch.get(key) ?? 0) < POLL_INTERVAL_MS) {
    return
  }

  await fetchProgressV3(context, bookUuid, format)
}

export async function isV2UploadBlocked(
  bookUuid: UUID,
  format?: ProgressFormat,
): Promise<boolean> {
  const record = format ? await getProgression(bookUuid, format) : undefined
  const records = format
    ? record
      ? [record]
      : []
    : (await getProgressions()).filter((record) => record.bookUuid === bookUuid)

  return records.some((record) => {
    const key = progressKey(bookUuid, record.format)
    if (
      record.state === "confirmed" ||
      attemptedVersions.get(key) === record.version
    ) {
      return true
    }
    if (terminalVersions.get(key) === record.version) {
      return true
    }
    return (
      record.state === "unconfirmed" &&
      (pendingUploads.get(progressKey(bookUuid, record.format))?.authWait ??
        false)
    )
  })
}

export async function resumeProgressSync(
  context: ProgressSyncContext,
): Promise<void> {
  for (const pending of pendingUploads.values()) {
    pending.authWait = false
    pending.retryDelay = 0
  }
  await syncProgressV3(context, { startup: true })
}

export function resetProgressSyncState() {
  for (const pending of pendingUploads.values()) clearScheduled(pending)
  pendingUploads.clear()
  attemptedVersions.clear()
  terminalVersions.clear()
  fetchedRecords.clear()
  failedFetches.clear()
  lastConfirmedFetch.clear()
}
