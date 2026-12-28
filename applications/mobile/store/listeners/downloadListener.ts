import {
  type DownloadTask,
  completeHandler,
  createDownloadTask,
  getExistingDownloadTasks,
  setConfig,
} from "@kesha-antonov/react-native-background-downloader"
import {
  type ForkedTask,
  type ForkedTaskAPI,
  TaskAbortError,
} from "@reduxjs/toolkit"
import { Directory, File } from "expo-file-system"
import * as SecureStore from "expo-secure-store"
import { type Kysely, sql } from "kysely"
import { AppState, Platform } from "react-native"

import { getBook, removeBookDownloads } from "@/database/books"
import { db, rawDb } from "@/database/db"
import { getPreference } from "@/database/preferences"
import { type DB } from "@/database/schema"
import { getServer } from "@/database/servers"
import { describeError } from "@/describeError"
import {
  confirmDownloadNotifications,
  hasNotificationPermission,
  requestNotificationPermission,
} from "@/lib/notificationPermission"
import { logger } from "@/logger"
import {
  type ReadiumManifest,
  Storyteller,
  buildAudiobookManifest,
  extractArchive,
  getPositions,
  openPublication,
} from "@/modules/readium"
import type {
  ReadiumClip,
  ReadiumLocator,
} from "@/modules/readium/src/Readium.types"
import { databaseReady, progressSyncRequested } from "@/store/actions"
import { type AppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"
import {
  deleteLocalBookFiles,
  getLocalBookArchiveUrl,
  getLocalBookExtractedUrl,
} from "@/store/persistence/files"
import { getDownloadUrl } from "@/store/serverApi"
import { transferFeedbackSlice } from "@/store/slices/transferFeedbackSlice"
import { type UUID, randomUUID } from "@/uuid"

import { createDownloadProgressHandler } from "./downloadProgress"
import { startAppListening } from "./listenerMiddleware"

type DownloadFormat = "ebook" | "audiobook" | "readaloud"

interface Download {
  bookUuid: UUID
  format: DownloadFormat
}

function getDownloadKey({ bookUuid, format }: Download) {
  return `${bookUuid}.${format}`
}

// Each attempt gets its own task id, so a late event from an earlier attempt
// at the same book can't settle a newer one.
function createDownloadTaskId(download: Download) {
  return `${getDownloadKey(download)}.${randomUUID()}`
}

async function stopDownloadTask(task: DownloadTask) {
  try {
    await task.stop()
  } catch (e) {
    logger.error(`Failed to stop download task ${task.id}`)
    logger.error(describeError(e))
  }
}

function selectDownloads(tr: Kysely<DB>, status: "DOWNLOADING" | "QUEUED") {
  return tr
    .selectFrom("audiobook")
    .select([
      "bookUuid",
      "downloadQueuePosition",
      sql.lit("audiobook").as("format"),
    ])
    .where("audiobook.downloadStatus", "=", status)
    .union(
      tr
        .selectFrom("ebook")
        .select([
          "bookUuid",
          "downloadQueuePosition",
          sql.lit("ebook").as("format"),
        ])
        .where("ebook.downloadStatus", "=", status),
    )
    .union(
      tr
        .selectFrom("readaloud")
        .select([
          "bookUuid",
          "downloadQueuePosition",
          sql.lit("readaloud").as("format"),
        ])
        .where("readaloud.downloadStatus", "=", status),
    )
    .orderBy("downloadQueuePosition", "asc")
}

/**
 * The download to run next, marked as downloading: one already marked as
 * downloading that isn't running (requested while nothing was running, or left
 * over from when the app was stopped), or else the first in the queue.
 */
async function claimNextDownload(): Promise<Download | null> {
  return db.transaction().execute(async (tr) => {
    const downloading = await selectDownloads(tr, "DOWNLOADING")
      .limit(1)
      .executeTakeFirst()
    if (downloading) {
      return {
        bookUuid: downloading.bookUuid,
        format: downloading.format as DownloadFormat,
      }
    }

    const queued = await selectDownloads(tr, "QUEUED")
      .limit(1)
      .executeTakeFirst()
    if (!queued) return null

    const next = {
      bookUuid: queued.bookUuid,
      format: queued.format as DownloadFormat,
    }
    await tr
      .updateTable(next.format)
      .set({ downloadStatus: "DOWNLOADING" })
      .where("bookUuid", "=", next.bookUuid)
      .execute()
    return next
  })
}

interface RestoredTask {
  key: string
  task: DownloadTask
}

/**
 * A download outlives the app: the system keeps the transfer going after the
 * app is stopped, but the book stays marked as downloading. Keep the transfer
 * for that book, so the queue picks it back up instead of starting over, and
 * stop the rest.
 */
async function restoreDownloadTask() {
  let restored: RestoredTask | null = null
  try {
    const tasks = await getExistingDownloadTasks()

    // Only one book is marked as downloading at a time.
    const downloading = await selectDownloads(db, "DOWNLOADING")
      .limit(1)
      .executeTakeFirst()
    const key =
      downloading &&
      getDownloadKey({
        bookUuid: downloading.bookUuid,
        format: downloading.format as DownloadFormat,
      })

    for (const task of tasks) {
      if (key && !restored && task.id.startsWith(`${key}.`)) {
        restored = { key, task }
      } else {
        // Its download was cancelled or replaced while the app was stopped.
        await stopDownloadTask(task)
      }
    }
  } catch (e) {
    logger.error(`Failed to restore downloads`)
    logger.error(describeError(e))
  }
  return restored
}

const queue = {
  /** The download running now. */
  current: null as { key: string; task: ForkedTask<void> } | null,
  /** A transfer the system kept running, until the queue picks it up. */
  restored: null as RestoredTask | null,
}

let askingForNotificationPermission = false

startAppListening({
  matcher: localApi.endpoints.downloadBook.matchPending,
  effect: async (_action, listenerApi) => {
    if (Platform.OS !== "android") return
    if (askingForNotificationPermission) return

    askingForNotificationPermission = true
    try {
      if ((await getPreference("downloadNotifications")) !== null) return

      let enabled = await hasNotificationPermission()
      if (!enabled && (await confirmDownloadNotifications())) {
        enabled = (await requestNotificationPermission()) === "granted"
      }

      await listenerApi
        .dispatch(
          localApi.endpoints.updateGlobalPreference.initiate({
            name: "downloadNotifications",
            value: enabled,
          }),
        )
        .unwrap()
    } catch (e) {
      logger.error(`Failed to request notification permission`)
      logger.error(describeError(e))
    } finally {
      askingForNotificationPermission = false
    }
  },
})

startAppListening({
  matcher: localApi.endpoints.updateGlobalPreference.matchPending,
  effect: (action) => {
    const { name, value } = action.meta.arg.originalArgs
    if (name !== "downloadNotifications") return

    setConfig({ showNotificationsEnabled: value !== false })
  },
})

// Cancelling a download stops its transfer, whether it is running or was
// restored at launch and the queue hasn't picked it up yet.
startAppListening({
  matcher: localApi.endpoints.cancelDownload.matchPending,
  effect: (action) => {
    const key = getDownloadKey(action.meta.arg.originalArgs)

    if (queue.current?.key === key) {
      logger.debug(`Cancelling download for ${key}`)
      queue.current.task.cancel()
    }

    if (queue.restored?.key === key) {
      void stopDownloadTask(queue.restored.task)
      queue.restored = null
    }
  },
})

// The download queue runs for as long as the app does. Downloads run one at a
// time, each in a forked task that cancelling the download aborts. The queue
// looks for the next download whenever one ends, however it ended, and whenever
// a download is requested.
startAppListening({
  actionCreator: databaseReady,
  effect: async (_action, listenerApi) => {
    listenerApi.unsubscribe()

    // Android runs each download as a user-initiated data transfer job, which
    // keeps going while the app is in the background but must show a
    // notification.
    setConfig({
      showNotificationsEnabled:
        (await getPreference("downloadNotifications")) !== false,
    })

    // Listen for requests before looking at the queue, so a request made while
    // it looks isn't missed.
    let requested = listenerApi.take(
      localApi.endpoints.downloadBook.matchFulfilled,
    )

    queue.restored = await restoreDownloadTask()
    await rawDb.flushPendingReactiveQueries()
    listenerApi.dispatch(localApi.util.invalidateTags(["Books"]))

    for (;;) {
      await waitUntilDownloadsCanStart()

      let next: Download | null
      try {
        next = await claimNextDownload()
      } catch (e) {
        logger.error(`Failed to read the download queue`)
        logger.error(describeError(e))
        next = null
      }

      if (!next) {
        await requested
        requested = listenerApi.take(
          localApi.endpoints.downloadBook.matchFulfilled,
        )
        continue
      }

      const download = next
      const key = getDownloadKey(download)

      let restoredTask: DownloadTask | undefined
      if (queue.restored?.key === key) {
        restoredTask = queue.restored.task
        queue.restored = null
      }

      const downloadTask = listenerApi.fork((forkApi) =>
        runDownload(download, restoredTask, forkApi, listenerApi.dispatch),
      )
      queue.current = { key, task: downloadTask }

      // Settles once the download has finished cleaning up, cancelled or not.
      await downloadTask.result
      queue.current = null
    }
  },
})

/**
 * A download started while the app is in the background goes badly: Android
 * won't let the app start the job or foreground service it runs in, so it
 * fails, and iOS treats it as discretionary, so it crawls. Hold the queue until
 * the app is in the foreground again. The download that's already running
 * carries on in the meantime.
 */
function waitUntilDownloadsCanStart() {
  if (AppState.currentState !== "background") {
    return Promise.resolve()
  }
  return new Promise<void>((resolve) => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        subscription.remove()
        resolve()
      }
    })
  })
}

/**
 * Wait for a transfer to finish. A task restored from the system may already
 * have ended before the app got to it, and won't report that again.
 */
function waitForDownloadTask(
  task: DownloadTask,
  onProgress: (bytesDownloaded: number, bytesTotal: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    switch (task.state) {
      case "DONE":
        resolve()
        return
      case "FAILED":
        reject(new Error(`Download failed (${task.errorCode})`))
        return
      case "STOPPED":
        reject(new Error(`Download was stopped`))
        return
    }
    task
      .progress(({ bytesDownloaded, bytesTotal }) => {
        onProgress(bytesDownloaded, bytesTotal)
      })
      .done(() => {
        resolve()
      })
      .error(({ error, errorCode }) => {
        reject(new Error(`${error} (${errorCode})`))
      })
  })
}

/**
 * Download, extract and cache one book format, as a forked task: cancelling
 * the fork stops the transfer and cleans up. Never throws.
 */
async function runDownload(
  download: Download,
  restoredTask: DownloadTask | undefined,
  forkApi: ForkedTaskAPI,
  dispatch: AppDispatch,
) {
  const { bookUuid, format } = download

  function updateCachedDownloadState(state: {
    downloadStatus?: "ERROR" | "DOWNLOADED" | "DOWNLOADING"
    downloadProgress?: number
  }) {
    dispatch(
      localApi.util.updateQueryData("getBook", { uuid: bookUuid }, (book) => {
        if (!book?.[format]) return
        Object.assign(book[format], state)
      }),
    )
  }

  // The server packages an audiobook before it sends the first byte, which can
  // take minutes with no progress to show, so say so until the bytes come.
  let preparingAudiobook = false
  function endAudiobookPreparation() {
    if (!preparingAudiobook) return
    preparingAudiobook = false
    dispatch(transferFeedbackSlice.actions.audiobookPreparationEnded())
  }

  function throwIfCancelled() {
    if (forkApi.signal.aborted) {
      throw new TaskAbortError(String(forkApi.signal.reason))
    }
  }

  let task = restoredTask
  const localBookArchiveUri = getLocalBookArchiveUrl(bookUuid, format)
  const localExtractedUri = getLocalBookExtractedUrl(bookUuid, format)

  const downloadProgress = createDownloadProgressHandler(
    async (isActive, bytesDownloaded: number, bytesTotal: number) => {
      // The total is -1 when the response has no Content-Length.
      if (bytesTotal <= 0) return
      const progress = Math.round((bytesDownloaded / bytesTotal) * 100)
      // Only while it is downloading: cancelling clears the status.
      const { numUpdatedRows } = await db
        .updateTable(format)
        .set({ downloadProgress: progress })
        .where("bookUuid", "=", bookUuid)
        .where("downloadStatus", "=", "DOWNLOADING")
        .executeTakeFirst()

      if (!isActive() || !numUpdatedRows) return

      updateCachedDownloadState({
        downloadStatus: "DOWNLOADING",
        downloadProgress: progress,
      })

      // TODO: Support pausing
    },
    250,
  )

  // A stopped task reports nothing, so stop it when the download is cancelled.
  function onCancel() {
    downloadProgress.cancel()
    if (task) void stopDownloadTask(task)
  }
  forkApi.signal.addEventListener("abort", onCancel)

  try {
    logger.debug(`Starting download for ${bookUuid} (${format})`)
    const book = await forkApi.pause(getBook(bookUuid))
    if (!book) throw new Error(`Book ${bookUuid} no longer exists`)

    // A cancel can land after the queue claimed this download and before the
    // cancel listener could see it running.
    const row = await forkApi.pause(
      db
        .selectFrom(format)
        .select("downloadStatus")
        .where("bookUuid", "=", bookUuid)
        .executeTakeFirst(),
    )
    if (row?.downloadStatus !== "DOWNLOADING") {
      throw new TaskAbortError("download-cleared")
    }

    // The transfer finished while the app was stopped, but the app didn't hear
    // about it in time. iOS moves the archive into place only once it is
    // complete, and the archive is deleted once extracted. (Android writes the
    // archive as it downloads, so an archive there may be partial.)
    const archiveFile = new File(localBookArchiveUri)
    if (!task && Platform.OS === "ios" && archiveFile.exists) {
      logger.debug(`Found a downloaded archive for ${bookUuid} (${format})`)
    } else {
      if (!task) {
        if (!book.serverUuid) {
          throw new Error(
            `Attempted to download a book that did not originate from a server`,
          )
        }
        const server = await forkApi.pause(getServer(book.serverUuid))
        const token = await forkApi.pause(
          SecureStore.getItemAsync(`server.${server.uuid}.token`),
        )

        archiveFile.parentDirectory.create({
          idempotent: true,
          intermediates: true,
        })

        // iOS runs the transfer in a background URL session and Android in a
        // user-initiated data transfer job, so it continues while the app is
        // in the background.
        task = createDownloadTask({
          id: createDownloadTaskId(download),
          url: getDownloadUrl(server.baseUrl, bookUuid, format),
          // The downloader wants a path, not a file:// URL.
          destination: decodeURIComponent(new URL(archiveFile.uri).pathname),
          headers: {
            Authorization: `Bearer ${token}`,
            ...(format === "audiobook" && {
              Accept: "application/audiobook+zip",
            }),
          },
          notificationTitle: book.title,
        })
        task.start()
      } else if (task.state === "PAUSED") {
        logger.debug(`Resuming paused download for ${bookUuid} (${format})`)
        await forkApi.pause(task.resume())
      }

      if (format === "audiobook" && task.bytesDownloaded === 0) {
        preparingAudiobook = true
        dispatch(
          transferFeedbackSlice.actions.audiobookPreparationStarted(book.title),
        )
      }

      await forkApi.pause(
        waitForDownloadTask(task, (bytes, total) => {
          if (bytes > 0) endAudiobookPreparation()
          void downloadProgress.update(bytes, total)
        }),
      )
      endAudiobookPreparation()
      downloadProgress.cancel()
    }

    // Extraction isn't interrupted, since its files would be deleted while it
    // wrote them; a cancellation takes effect once it is done.
    logger.debug(`Extracting archive for ${bookUuid} (${format})`)
    const extractedDirectory = new Directory(localExtractedUri)
    if (extractedDirectory.exists) {
      extractedDirectory.delete()
    }
    extractedDirectory.create({ idempotent: true, intermediates: true })
    await extractArchive(localBookArchiveUri, extractedDirectory.uri)
    throwIfCancelled()
    archiveFile.delete()

    let metadata
    if (format === "audiobook") {
      logger.debug(`Reading audiobook manifest for ${bookUuid} (${format})`)
      const manifestFile = new File(
        extractedDirectory,
        "manifest.audiobook-manifest",
      )
      const manifest = JSON.parse(await manifestFile.text()) as ReadiumManifest
      metadata = {
        manifest: JSON.stringify(manifest) as unknown as ReadiumManifest,
      }
    } else {
      logger.debug(`Reading EPUB manifest`)
      const epubManifest = await openPublication(bookUuid, localExtractedUri)
      logger.debug(`Building audiobook manifest`)
      const audioManifest = await buildAudiobookManifest(bookUuid)

      if (format === "readaloud" && !audioManifest.readingOrder.length) {
        // The audio tracks are derived from the media overlays, so an empty
        // reading order means they were never parsed. Caching that would leave
        // the book readable with dead audio, so fail the download instead.
        throw new Error(`Readaloud for book ${bookUuid} has no audio tracks`)
      }

      logger.debug("Retrieving overlay clips")
      const clips = await Storyteller.getOverlayClips(bookUuid)
      logger.debug("Retrieving positions")
      const positions = await getPositions(bookUuid)

      metadata = {
        ...(format === "ebook"
          ? {
              manifest: JSON.stringify(
                epubManifest,
              ) as unknown as ReadiumManifest,
            }
          : {
              epubManifest: JSON.stringify(
                epubManifest,
              ) as unknown as ReadiumManifest,
              audioManifest: JSON.stringify(
                audioManifest,
              ) as unknown as ReadiumManifest,
              clips: JSON.stringify(clips) as unknown as ReadiumClip[],
            }),
        positions: JSON.stringify(positions) as unknown as ReadiumLocator[],
      }

      if (!book.position && positions[0]) {
        logger.debug(`No local position for book, starting at beginning`)
        await db
          .insertInto("position")
          .values({
            uuid: randomUUID(),
            bookUuid,
            locator: JSON.stringify(positions[0]) as unknown as ReadiumLocator,
            timestamp: Date.now(),
          })
          .execute()
      }
    }
    throwIfCancelled()

    // Only if it is still downloading: a cancellation clears the status and
    // the files, and this must not bring them back.
    const { numUpdatedRows } = await db
      .updateTable(format)
      .set({
        ...metadata,
        downloadProgress: 100,
        downloadStatus: "DOWNLOADED",
      })
      .where("bookUuid", "=", bookUuid)
      .where("downloadStatus", "=", "DOWNLOADING")
      .executeTakeFirst()
    if (!numUpdatedRows) throw new TaskAbortError("download-cleared")

    await rawDb.flushPendingReactiveQueries()

    updateCachedDownloadState({
      downloadStatus: "DOWNLOADED",
      downloadProgress: 100,
    })
    logger.debug(`Download complete for ${bookUuid} (${format})`)
    dispatch(progressSyncRequested({ bookUuid, format }))

    // The readaloud is downloaded now, so a failure here mustn't undo it.
    if (format === "readaloud") {
      logger.debug(`Removing standalone formats of ${bookUuid}`)
      try {
        for (const standaloneFormat of ["ebook", "audiobook"] as const) {
          await removeBookDownloads(bookUuid, standaloneFormat)
          await deleteLocalBookFiles(bookUuid, standaloneFormat)
        }
      } catch (e) {
        logger.error(`Failed to remove standalone formats of ${bookUuid}`)
        logger.error(describeError(e))
      }
    }
  } catch (e) {
    downloadProgress.cancel()

    if (forkApi.signal.aborted || e instanceof TaskAbortError) {
      logger.debug(`Download cancelled for ${bookUuid} (${format})`)
    } else {
      logger.error(`Failed to download ${format} for ${bookUuid}`)
      logger.error(describeError(e))

      try {
        await db
          .updateTable(format)
          .set({ downloadStatus: "ERROR" })
          .where("bookUuid", "=", bookUuid)
          .where("downloadStatus", "=", "DOWNLOADING")
          .execute()
        await rawDb.flushPendingReactiveQueries()
        updateCachedDownloadState({ downloadStatus: "ERROR" })
      } catch (e) {
        logger.error(`Failed to mark download as failed`)
        logger.error(describeError(e))
      }

      dispatch(
        transferFeedbackSlice.actions.bookTransferFailed(
          `Failed to download ${format}: ${describeError(e)}`,
        ),
      )
    }

    // A failed or cancelled download leaves nothing behind: no partial
    // extraction, and no archive a retry would mistake for a finished one.
    try {
      await deleteLocalBookFiles(bookUuid, format)
    } catch (e) {
      logger.error(`Failed to delete files for ${bookUuid} (${format})`)
      logger.error(describeError(e))
    }
  } finally {
    endAudiobookPreparation()

    // The fork aborts its signal when it completes, too.
    forkApi.signal.removeEventListener("abort", onCancel)

    dispatch(localApi.util.invalidateTags([{ type: "Books", id: bookUuid }]))

    // When iOS woke the app to finish the download in the background, this
    // tells it the archive is processed and the app can be suspended again.
    if (task) {
      try {
        await completeHandler(task.id)
      } catch (e) {
        logger.error(`Failed to complete background download`)
        logger.error(describeError(e))
      }
    }
  }
}
