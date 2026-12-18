import { createWriteStream } from "node:fs"
import { cp, mkdir, readFile, rm, stat } from "node:fs/promises"
import { dirname, join, resolve, sep } from "node:path"
import { type Readable } from "node:stream"
import { pipeline } from "node:stream/promises"

import { type Entry, open as openZip, type ZipFile as ZipReader } from "yauzl"

import { audioTrackName } from "@storyteller/align/process"

import { type AnyReport } from "@/alignmentReportView"
import { getAudiobookTracks } from "@/assets/audiobooks"
import { scan } from "@/assets/library/scanner/scan"
import { type Candidate } from "@/assets/library/scanner/types"
import {
  getAlignmentReportFilepath,
  getEmissionsFilepath,
  getProcessedAudioFilepath,
  getTranscriptionsFilepath,
} from "@/assets/paths"
import { addDirectory, addFile, createZip, endZip } from "@/assets/zip"
import { isAudioFile } from "@/audio"
import {
  type AlignmentDecisions,
  getAlignmentDecisions,
} from "@/database/alignmentDecisions"
import {
  createAlignmentReport,
  getAlignmentReportForBook,
} from "@/database/alignmentReports"
import { type BookWithRelations, getBook } from "@/database/books"
import { getJob } from "@/database/jobs"
import { getSettings } from "@/database/settings"
import { logger } from "@/logging"
import { type UUID } from "@/uuid"
import { getCurrentVersion } from "@/versions"
import { type RunConfig } from "@/work/runConfig"

const BUNDLE_MANIFEST = "bundle.json"

/**
 * The settings that change what the CTC alignment pipeline produces.
 */
const ALIGNMENT_SETTING_KEYS = [
  "language",
  "ctcEngine",
  "ctcDevice",
  "ctcModel",
  "ctcDtype",
  "ctcBatchSize",
  "alignmentGranularity",
  "alignmentAutoExclude",
] as const satisfies (keyof RunConfig)[]

type AlignmentSettings = Partial<
  Pick<RunConfig, (typeof ALIGNMENT_SETTING_KEYS)[number]>
>

function pickAlignmentSettings(
  settings: Partial<RunConfig>,
): AlignmentSettings {
  return Object.fromEntries(
    ALIGNMENT_SETTING_KEYS.filter((key) => key in settings).map((key) => [
      key,
      settings[key],
    ]),
  )
}

export type DebugBundleManifest = {
  bookId: UUID
  title: string
  createdAt: string
  /** The Storyteller version that created the bundle. */
  storytellerVersion: string
  bookLanguage: string | null
  alignment: {
    /** The Storyteller version that produced the bundled readaloud. */
    alignedByStorytellerVersion: string | null
    alignedAt: string | null
    alignedWith: string | null
    reportCreatedAt: string | null
    /**
     * The settings the job that produced the bundled alignment report ran
     * with, or null if the report has no job (e.g. it was imported).
     */
    jobSettings: AlignmentSettings | null
  }
  /** The server's settings when the bundle was created. */
  currentSettings: AlignmentSettings
  /** The user's chapter and audio decisions when the bundle was created. */
  decisions: AlignmentDecisions
}

export async function createDebugBundleManifest(
  book: BookWithRelations,
): Promise<DebugBundleManifest> {
  const report = await getAlignmentReportForBook(book.uuid)
  const job = report?.jobUuid ? await getJob(report.jobUuid) : null

  return {
    bookId: book.uuid,
    title: book.title,
    createdAt: new Date().toISOString(),
    storytellerVersion: getCurrentVersion(),
    bookLanguage: book.language,
    alignment: {
      alignedByStorytellerVersion: book.alignedByStorytellerVersion,
      alignedAt: book.alignedAt,
      alignedWith: book.alignedWith,
      reportCreatedAt: report?.createdAt ?? null,
      jobSettings: job?.config ? pickAlignmentSettings(job.config) : null,
    },
    currentSettings: pickAlignmentSettings(await getSettings()),
    decisions: await getAlignmentDecisions(book.uuid),
  }
}

export async function createDebugBundle(book: BookWithRelations) {
  const zipfile = createZip({
    name: BUNDLE_MANIFEST,
    data: JSON.stringify(await createDebugBundleManifest(book), null, 2),
  })

  if (book.ebook?.filepath) {
    await addFile(zipfile, book.ebook.filepath, "ebook.epub")
  }

  if (book.readaloud?.filepath) {
    await addFile(zipfile, book.readaloud.filepath, "readaloud.epub")
  }

  if (book.audiobook?.filepath) {
    const audiobookDir = book.audiobook.filepath
    const tracks = await getAudiobookTracks(audiobookDir).catch(
      (err: unknown) => {
        logger.warn({
          msg: `Leaving the audiobook out of the debug bundle for ${book.uuid}`,
          err,
        })
        return []
      },
    )
    for (const track of tracks) {
      await addFile(
        zipfile,
        track,
        `audiobook/${audioTrackName(track, audiobookDir)}`,
      )
    }
  }

  await addDirectory(
    zipfile,
    getProcessedAudioFilepath(book),
    "transcoded-audio",
    isAudioFile,
  )
  await addDirectory(zipfile, getEmissionsFilepath(book), "emissions")
  await addDirectory(zipfile, getTranscriptionsFilepath(book), "transcriptions")
  await addFile(
    zipfile,
    getAlignmentReportFilepath(book),
    "alignment-report.json",
  )

  return endZip(zipfile)
}

function openZipFile(path: string): Promise<ZipReader> {
  return new Promise((resolvePromise, reject) => {
    openZip(path, { lazyEntries: true, autoClose: false }, (error, zipfile) => {
      if (error) reject(error)
      else resolvePromise(zipfile)
    })
  })
}

function readEntries(zipfile: ZipReader): Promise<Entry[]> {
  return new Promise((resolvePromise, reject) => {
    const entries: Entry[] = []
    zipfile.on("entry", (entry: Entry) => {
      entries.push(entry)
      zipfile.readEntry()
    })
    zipfile.on("end", () => {
      resolvePromise(entries)
    })
    zipfile.on("error", reject)
    zipfile.readEntry()
  })
}

function openEntryStream(zipfile: ZipReader, entry: Entry): Promise<Readable> {
  return new Promise((resolvePromise, reject) => {
    zipfile.openReadStream(entry, (error, readable) => {
      if (error) reject(error)
      else resolvePromise(readable)
    })
  })
}

export async function isDebugBundle(path: string): Promise<boolean> {
  const zipfile = await openZipFile(path).catch(() => null)
  if (!zipfile) return false
  try {
    const entries = await readEntries(zipfile)
    return entries.some((entry) => entry.fileName === BUNDLE_MANIFEST)
  } finally {
    zipfile.close()
  }
}

async function extractZip(path: string, directory: string) {
  const root = resolve(directory)
  const zipfile = await openZipFile(path)
  try {
    const entries = await readEntries(zipfile)
    for (const entry of entries) {
      if (entry.fileName.endsWith("/")) continue
      const target = resolve(root, entry.fileName)
      if (!target.startsWith(root + sep)) continue
      await mkdir(dirname(target), { recursive: true })
      await pipeline(
        await openEntryStream(zipfile, entry),
        createWriteStream(target),
      )
    }
  } finally {
    zipfile.close()
  }
}

export async function importDebugBundle({
  zipPath,
  bookUuid,
  collectionUuid,
}: {
  zipPath: string
  bookUuid: UUID
  collectionUuid?: UUID | undefined
}) {
  const staging = join(dirname(zipPath), "debug-bundle")
  const has = (name: string) =>
    stat(join(staging, name)).then(
      () => true,
      () => false,
    )

  try {
    await extractZip(zipPath, staging)
    await rm(zipPath, { force: true })

    const manifest = JSON.parse(
      await readFile(join(staging, BUNDLE_MANIFEST), "utf-8"),
    ) as { title?: string }

    const shared = {
      folder: staging,
      bookUuidHint: bookUuid,
      importMode: "move" as const,
      ...(manifest.title && { titleHint: manifest.title }),
      ...(collectionUuid && { collections: [collectionUuid] }),
    }

    const candidates: Candidate[] = []
    if (await has("ebook.epub")) {
      candidates.push({
        ...shared,
        format: "ebook",
        filepath: join(staging, "ebook.epub"),
        epub2ImportStrategy: "replace",
      })
    }
    if (await has("readaloud.epub")) {
      candidates.push({
        ...shared,
        format: "readaloud",
        filepath: join(staging, "readaloud.epub"),
      })
    }
    if (await has("audiobook")) {
      candidates.push({
        ...shared,
        format: "audiobook",
        filepath: join(staging, "audiobook"),
      })
    }

    await scan({
      source: "upload",
      request: { kind: "candidates", candidates },
      options: { force: true },
      signal: new AbortController().signal,
    })

    const book = await getBook(bookUuid)
    if (!book) {
      throw new Error(`Importing the debug bundle created no book ${bookUuid}`)
    }

    const directories = [
      ["transcoded-audio", getProcessedAudioFilepath(book)],
      ["emissions", getEmissionsFilepath(book)],
      ["transcriptions", getTranscriptionsFilepath(book)],
    ] as const
    for (const [name, destination] of directories) {
      if (await has(name)) {
        await cp(join(staging, name), destination, { recursive: true })
      }
    }

    if (await has("alignment-report.json")) {
      const reportFilepath = getAlignmentReportFilepath(book)
      await mkdir(dirname(reportFilepath), { recursive: true })
      await cp(join(staging, "alignment-report.json"), reportFilepath)
      await createAlignmentReport({
        jobUuid: null,
        bookUuid,
        report: JSON.parse(
          await readFile(reportFilepath, "utf-8"),
        ) as AnyReport,
      })
    }
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
}
