import assert from "node:assert"
import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdtemp, mkdir, readFile, readdir, rm, stat } from "node:fs/promises"
import { dirname, join } from "node:path"
import { promisify } from "node:util"

import { describe, it } from "vitest"

import { setupTestDb } from "@/__tests__/harness/testDb"
import { createTestLibrary } from "@/__tests__/harness/testFs"
import { getAudiobookTracks } from "@/assets/audiobooks"
import { canonicalizePath } from "@/assets/library/scanner/folder"
import { scanLibrary } from "@/assets/library/scanner/scan"
import { getBooks } from "@/database/books"
import { createImportRule, getIgnorePaths } from "@/database/importRules"
import { type Job, getJob, getJobs } from "@/database/jobs"
import { DEFAULT_AUDIO_TRANSCODE_SUFFIX } from "@/database/settingsTypes"
import { ASSETS_DIR } from "@/directories"
import { ACTIVE_JOB_STATUSES, type JobStatus } from "@/jobStatuses"
import { type UUID } from "@/uuid"
import { enqueueBookTranscode } from "@/work/distributor"
import { type TranscodeJobConfig } from "@/work/transcodeConfig"

const execFileAsync = promisify(execFile)

async function makeMp3(
  dir: string,
  name: string,
  frequency = 440,
): Promise<string> {
  const filepath = join(dir, name)
  await execFileAsync("ffmpeg", [
    "-nostdin",
    "-y",
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=${frequency}:sample_rate=44100:duration=2`,
    "-codec:a",
    "libmp3lame",
    "-b:a",
    "64k",
    filepath,
  ])
  return filepath
}

async function makeVbrMp3(dir: string, name: string): Promise<string> {
  const filepath = join(dir, name)
  await execFileAsync("ffmpeg", [
    "-nostdin",
    "-y",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:sample_rate=44100:duration=2",
    "-codec:a",
    "libmp3lame",
    "-q:a",
    "2",
    filepath,
  ])
  return filepath
}

async function makeOpusFile(dir: string, name: string): Promise<string> {
  const filepath = join(dir, name)
  await execFileAsync("ffmpeg", [
    "-nostdin",
    "-y",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440:sample_rate=44100:duration=2",
    "-codec:a",
    "libopus",
    "-b:a",
    "64k",
    "-f",
    "mp4",
    filepath,
  ])
  return filepath
}

function transcodeConfig(
  overrides: Partial<TranscodeJobConfig> = {},
): TranscodeJobConfig {
  return {
    strategy: "replace",
    codec: "libopus",
    bitrate: null,
    suffix: DEFAULT_AUDIO_TRANSCODE_SUFFIX,
    parallelism: 1,
    ...overrides,
  }
}

async function listDir(dir: string): Promise<string[]> {
  return (await readdir(dir)).toSorted()
}

async function visibleFiles(dir: string): Promise<string[]> {
  return (await readdir(dir)).filter((name) => !name.startsWith(".")).toSorted()
}

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch (err) {
    if (err instanceof Error && "code" in err && err.code === "ENOENT") {
      return false
    }
    throw err
  }
}

async function waitForBookJob(bookUuid: UUID): Promise<Job> {
  for (let attempt = 0; attempt < 600; attempt++) {
    const jobs = await getJobs()
    const job = jobs.find((candidate) => candidate.bookUuid === bookUuid)
    if (
      job &&
      !(ACTIVE_JOB_STATUSES as readonly JobStatus[]).includes(job.status)
    ) {
      return job
    }
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error("timed out waiting for the book's transcode job to finish")
}

async function waitForJob(uuid: UUID): Promise<Job> {
  for (let attempt = 0; attempt < 600; attempt++) {
    const job = await getJob(uuid)
    if (
      job &&
      !(ACTIVE_JOB_STATUSES as readonly JobStatus[]).includes(job.status)
    ) {
      return job
    }
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error("timed out waiting for the job to finish")
}

const SIGNAL = () => new AbortController().signal

describe("audiobook transcode-at-import", () => {
  it("replace swaps the source files in place for the target container's extension", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "replace",
    })
    await using library = await createTestLibrary("audio-replace")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("replace-b1")
    await makeMp3(folder.path, "track1.mp3")
    await makeMp3(folder.path, "track2.mp3")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)
    assert.strictEqual(
      book.audiobook?.filepath,
      await canonicalizePath(folder.path),
    )

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.type, "book_transcode")
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.deepStrictEqual(await visibleFiles(folder.path), [
      "track1.m4b",
      "track2.m4b",
    ])
    assert.deepStrictEqual(await listDir(folder.path), [
      "track1.m4b",
      "track2.m4b",
    ])
    const tracks = await getAudiobookTracks(folder.path)
    assert.strictEqual(tracks.length, 2)
  })

  it("backup-and-convert hides the originals beside the transcoded files", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "backup-and-convert",
    })
    await using library = await createTestLibrary("audio-backup")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("backup-b1")
    const trackPath = await makeMp3(folder.path, "track1.mp3")
    const originalBytes = await readFile(trackPath)

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.deepStrictEqual(await visibleFiles(folder.path), ["track1.m4b"])
    assert.deepStrictEqual(await listDir(folder.path), [
      ".track1_backup.mp3",
      "track1.m4b",
    ])

    const backupBytes = await readFile(join(folder.path, ".track1_backup.mp3"))
    assert.ok(
      backupBytes.equals(originalBytes),
      "the hidden backup must hold the untouched source bytes",
    )

    const tracks = await getAudiobookTracks(folder.path)
    assert.strictEqual(tracks.length, 1)
  })

  it("convert-alongside writes suffixed outputs into the book's folder", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "convert-alongside",
    })
    await using library = await createTestLibrary("audio-alongside")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("alongside-b1")
    const originalDir = await canonicalizePath(folder.path)
    const trackPath = await makeMp3(folder.path, "track1.mp3")
    const originalBytes = await readFile(trackPath)

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.type, "book_transcode")
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.deepStrictEqual(await visibleFiles(originalDir), [
      "track1.mp3",
      "track1_transcoded.m4b",
    ])
    assert.strictEqual(
      await exists(`${originalDir}_transcoded`),
      false,
      "no sibling directory may be written",
    )

    assert.ok(
      (await readFile(trackPath)).equals(originalBytes),
      "the original file must be byte-identical after import",
    )

    const after = await getBooks()
    assert.strictEqual(after.length, 1)
    assert.strictEqual(
      after[0]?.audiobook?.filepath,
      originalDir,
      "the book keeps its folder; there is no repoint",
    )

    const ignorePaths = await getIgnorePaths()
    assert.ok(
      ignorePaths.includes(join(originalDir, "track1.mp3")),
      "the transcoded original must carry its own ignore rule",
    )
    assert.ok(
      !ignorePaths.includes(originalDir),
      "the book folder itself must not be ignored — it may hold the book's epub",
    )

    const rules = await _db.db
      .selectFrom("importRule")
      .select(["source", "bookUuid"])
      .where("path", "=", join(originalDir, "track1.mp3"))
      .execute()
    assert.strictEqual(rules.length, 1)
    const rule = rules[0]
    assert.ok(rule)
    assert.strictEqual(rule.source, "import-backup")
    assert.strictEqual(
      rule.bookUuid,
      book.uuid,
      "the rule must be attributed to the book so deleting the book cleans it up",
    )

    const tracks = await getAudiobookTracks(originalDir)
    assert.deepStrictEqual(tracks, [join(originalDir, "track1_transcoded.m4b")])

    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const rescanned = await getBooks()
    assert.strictEqual(rescanned.length, 1)
    assert.strictEqual(
      rescanned[0]?.audiobook?.filepath,
      originalDir,
      "a rescan must not repoint the book or duplicate it",
    )
  })

  it("convert-alongside keeps an epub in the same folder discoverable", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "convert-alongside",
    })
    await using library = await createTestLibrary("audio-alongside-epub")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("alongside-epub-b1", {
      ebook: "moby-dick",
    })
    const originalDir = await canonicalizePath(folder.path)
    const epubPath = join(originalDir, "moby-dick.epub")
    const epubBytes = await readFile(epubPath)
    await makeMp3(folder.path, "track1.mp3")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)
    const ebookFilepath = book.ebook?.filepath
    const audiobookFilepath = book.audiobook?.filepath
    assert.ok(ebookFilepath)
    assert.ok(audiobookFilepath)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.ok(
      (await readFile(epubPath)).equals(epubBytes),
      "the epub must be byte-identical after import",
    )

    const after = await getBooks()
    assert.strictEqual(after.length, 1)
    const afterBook = after[0]
    assert.ok(afterBook)
    assert.strictEqual(afterBook.ebook?.filepath, ebookFilepath)
    assert.strictEqual(
      afterBook.audiobook?.filepath,
      originalDir,
      "the audiobook stays in the folder shared with the epub",
    )

    const ignorePaths = await getIgnorePaths()
    assert.ok(
      !ignorePaths.includes(epubPath),
      "the epub sharing the folder with the audio must not be ignored",
    )
    assert.ok(
      ignorePaths.includes(join(originalDir, "track1.mp3")),
      "only the audio originals get ignore rules",
    )

    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const rescanned = await getBooks()
    assert.strictEqual(rescanned.length, 1)
    const rescanBook = rescanned[0]
    assert.ok(rescanBook)
    assert.strictEqual(rescanBook.audiobook?.filepath, originalDir)
    assert.strictEqual(rescanBook.ebook?.filepath, ebookFilepath)
    assert.ok((await readFile(epubPath)).equals(epubBytes))
  })

  it("removes the outputs and the rules when the alongside transcode fails", async () => {
    using _db = setupTestDb({
      codec: "not-a-real-codec",
      audioImportStrategy: "convert-alongside",
    })
    await using library = await createTestLibrary("audio-alongside-failure")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("alongside-fail-b1")
    const originalDir = await canonicalizePath(folder.path)
    const trackPath = await makeMp3(folder.path, "track1.mp3")
    const originalBytes = await readFile(trackPath)

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "ERROR")
    assert.ok(job.error)

    assert.deepStrictEqual(
      await listDir(originalDir),
      ["track1.mp3"],
      "a failed transcode must leave no outputs behind",
    )
    assert.ok(
      (await readFile(trackPath)).equals(originalBytes),
      "a failed transcode must leave the source bytes alone",
    )

    const ignorePaths = await getIgnorePaths()
    assert.ok(
      !ignorePaths.includes(join(originalDir, "track1.mp3")),
      "a failed transcode must remove the ignore rules it added",
    )
  })

  it("user-created ignore rules do not remove files from track listings", async () => {
    using _db = setupTestDb({ codec: null })
    await using library = await createTestLibrary("audio-listing-scope")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("scope-b1")
    const folderDir = await canonicalizePath(folder.path)
    await makeMp3(folder.path, "track1.mp3")
    await makeMp3(folder.path, "track2.mp3")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    assert.ok(books[0])

    await createImportRule({
      kind: "ignore",
      path: join(folderDir, "track1.mp3"),
    })
    assert.strictEqual(
      (await getAudiobookTracks(folderDir)).length,
      2,
      "a user ignore rule on a file must not remove it from the book's listing",
    )

    await createImportRule({ kind: "ignore", path: folderDir })
    assert.strictEqual(
      (await getAudiobookTracks(folderDir)).length,
      2,
      "a user ignore rule on the folder must not remove the book's tracks",
    )
  })

  it("enqueues nothing when the strategy is skip", async () => {
    using _db = setupTestDb({ codec: "libopus" })
    await using library = await createTestLibrary("audio-skip")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("skip-b1")
    const trackPath = await makeMp3(folder.path, "track1.mp3")
    const originalBytes = await readFile(trackPath)

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    assert.deepStrictEqual(await getJobs(), [])
    assert.ok((await readFile(trackPath)).equals(originalBytes))
    assert.deepStrictEqual(await listDir(folder.path), ["track1.mp3"])
  })

  it("enqueues nothing while no codec is selected, whatever the strategy", async () => {
    using _db = setupTestDb({
      codec: null,
      audioImportStrategy: "replace",
    })
    await using library = await createTestLibrary("audio-no-codec")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("nocodec-b1")
    const trackPath = await makeMp3(folder.path, "track1.mp3")
    const originalBytes = await readFile(trackPath)

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    assert.deepStrictEqual(await getJobs(), [])
    assert.ok((await readFile(trackPath)).equals(originalBytes))
    assert.deepStrictEqual(await listDir(folder.path), ["track1.mp3"])
  })

  it("honors a per-import-rule strategy override over the global setting", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "skip",
    })
    await using library = await createTestLibrary("audio-rule-override")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("override-b1")
    await makeMp3(folder.path, "track1.mp3")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
      audioImportStrategy: "replace",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")
    assert.deepStrictEqual(await visibleFiles(folder.path), ["track1.m4b"])
  })

  it("transcodes the relocated copy in move mode", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "replace",
    })
    await using library = await createTestLibrary("audio-move")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder(
      `move-b1-${randomUUID().slice(0, 8)}`,
    )
    const trackPath = await makeMp3(folder.path, "track1.mp3")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "move",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)
    assert.ok(book.audiobook?.filepath.startsWith(ASSETS_DIR))

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.deepStrictEqual(await visibleFiles(book.audiobook!.filepath), [
      "track1.m4b",
    ])
    assert.strictEqual(
      await exists(trackPath),
      false,
      "move mode must have relocated the source file",
    )
  })

  it("transcodes a copy in copy mode and leaves the source untouched", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "backup-and-convert",
    })
    await using library = await createTestLibrary("audio-copy")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder(
      `copy-b1-${randomUUID().slice(0, 8)}`,
    )
    const trackPath = await makeMp3(folder.path, "track1.mp3")
    const originalBytes = await readFile(trackPath)

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "copy",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)
    assert.ok(book.audiobook?.filepath.startsWith(ASSETS_DIR))

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.ok(
      (await readFile(trackPath)).equals(originalBytes),
      "copy mode must leave the source file alone",
    )
    assert.deepStrictEqual(await visibleFiles(book.audiobook!.filepath), [
      "track1.m4b",
    ])
    assert.deepStrictEqual(await listDir(book.audiobook!.filepath), [
      ".track1_backup.mp3",
      "track1.m4b",
    ])
  })

  it("replace leaves a hardlinked source file's inode and bytes untouched", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "replace",
    })

    await mkdir(dirname(ASSETS_DIR), { recursive: true })
    const root = await mkdtemp(join(dirname(ASSETS_DIR), "audio-hardlink-"))

    try {
      const folder = join(root, `hardlink-b1-${randomUUID().slice(0, 8)}`)
      await mkdir(folder, { recursive: true })
      const trackPath = await makeMp3(folder, "track1.mp3")
      const originalBytes = await readFile(trackPath)
      const sourceStat = await stat(trackPath)

      await createImportRule({
        kind: "watch",
        path: await canonicalizePath(root),
        importMode: "hardlink",
      })
      await scanLibrary({ source: "manual", signal: SIGNAL() })

      const books = await getBooks()
      assert.strictEqual(books.length, 1)
      const book = books[0]
      assert.ok(book)

      const job = await waitForBookJob(book.uuid)
      assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

      const afterStat = await stat(trackPath)
      assert.strictEqual(afterStat.ino, sourceStat.ino)
      assert.ok((await readFile(trackPath)).equals(originalBytes))

      assert.deepStrictEqual(await visibleFiles(book.audiobook!.filepath), [
        "track1.m4b",
      ])
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it("errors the job and leaves the book untouched when ffmpeg fails", async () => {
    using _db = setupTestDb({
      codec: "not-a-real-codec",
      audioImportStrategy: "backup-and-convert",
    })
    await using library = await createTestLibrary("audio-failure")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("failure-b1")
    const trackPath = await makeMp3(folder.path, "track1.mp3")
    const originalBytes = await readFile(trackPath)

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "ERROR")
    assert.ok(job.error)

    assert.ok(
      (await readFile(trackPath)).equals(originalBytes),
      "a failed transcode must leave the source bytes alone",
    )
    assert.deepStrictEqual(await listDir(folder.path), ["track1.mp3"])
  })

  it("replace leaves a file already in the target encoding untouched", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "replace",
    })
    await using library = await createTestLibrary("audio-copied-replace")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("copied-replace-b1")
    const trackPath = await makeOpusFile(folder.path, "track1.m4b")
    const originalBytes = await readFile(trackPath)

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.deepStrictEqual(await listDir(folder.path), ["track1.m4b"])
    assert.ok(
      (await readFile(trackPath)).equals(originalBytes),
      "a copied file must keep its bytes and gain no backup",
    )
  })

  it("convert-alongside copies a file already in the target encoding with the suffix", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "convert-alongside",
    })
    await using library = await createTestLibrary("audio-copied-alongside")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("copied-alongside-b1")
    const originalDir = await canonicalizePath(folder.path)
    const trackPath = await makeOpusFile(folder.path, "track1.m4b")
    const originalBytes = await readFile(trackPath)

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.deepStrictEqual(await visibleFiles(originalDir), [
      "track1.m4b",
      "track1_transcoded.m4b",
    ])
    assert.ok(
      (await readFile(join(originalDir, "track1_transcoded.m4b"))).equals(
        originalBytes,
      ),
      "the suffixed output must be a byte-identical copy",
    )
    assert.ok(
      (await readFile(trackPath)).equals(originalBytes),
      "the source must be left alone",
    )
  })

  it("re-encodes a VBR mp3 even when the target codec is mp3", async () => {
    using _db = setupTestDb({
      codec: "libmp3lame",
      audioImportStrategy: "backup-and-convert",
    })
    await using library = await createTestLibrary("audio-vbr-mp3")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("vbr-b1")
    const trackPath = await makeVbrMp3(folder.path, "track1.mp3")
    const originalBytes = await readFile(trackPath)

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.deepStrictEqual(await listDir(folder.path), [
      ".track1_backup.mp3",
      "track1.mp3",
    ])
    assert.ok(
      (await readFile(join(folder.path, ".track1_backup.mp3"))).equals(
        originalBytes,
      ),
      "the hidden backup must hold the VBR source",
    )
  })

  it("leaves a CBR mp3 alone when the target codec is mp3", async () => {
    using _db = setupTestDb({
      codec: "libmp3lame",
      audioImportStrategy: "backup-and-convert",
    })
    await using library = await createTestLibrary("audio-cbr-mp3")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("cbr-b1")
    const trackPath = await makeMp3(folder.path, "track1.mp3")
    const originalBytes = await readFile(trackPath)

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.deepStrictEqual(await listDir(folder.path), ["track1.mp3"])
    assert.ok(
      (await readFile(trackPath)).equals(originalBytes),
      "a CBR mp3 already matches an mp3 target",
    )
  })

  it("re-encodes an opus file whose bitrate misses the target tier", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      bitrate: "32K",
      audioImportStrategy: "backup-and-convert",
    })
    await using library = await createTestLibrary("audio-bitrate-mismatch")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("mismatch-b1")
    await makeOpusFile(folder.path, "track1.m4b")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.deepStrictEqual(await listDir(folder.path), [
      ".track1_backup.m4b",
      "track1.m4b",
    ])
  })

  it("an alongside re-run with the same settings is a no-op", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "convert-alongside",
    })
    await using library = await createTestLibrary("audio-rerun-alongside")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("rerun-alongside-b1")
    const originalDir = await canonicalizePath(folder.path)
    await makeMp3(folder.path, "track1.mp3")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const firstJob = await waitForBookJob(book.uuid)
    assert.strictEqual(firstJob.status, "DONE", firstJob.error ?? "(no error)")

    const outputPath = join(originalDir, "track1_transcoded.m4b")
    const firstOutputBytes = await readFile(outputPath)
    const firstStat = await stat(outputPath)

    const job = await enqueueBookTranscode(
      book.uuid,
      transcodeConfig({ strategy: "convert-alongside" }),
    )
    const finished = await waitForJob(job.uuid)
    assert.strictEqual(finished.status, "DONE", finished.error ?? "(no error)")

    const afterStat = await stat(outputPath)
    assert.strictEqual(
      afterStat.mtimeMs,
      firstStat.mtimeMs,
      "the fast path must not rewrite the output",
    )
    assert.ok((await readFile(outputPath)).equals(firstOutputBytes))

    const ignorePaths = await getIgnorePaths()
    assert.ok(
      ignorePaths.includes(join(originalDir, "track1.mp3")),
      "the original's ignore rule must survive the no-op re-run",
    )
    assert.ok(
      !ignorePaths.includes(outputPath),
      "the output must not carry an ignore rule",
    )
  })

  it("does not rebuild when only the source content changed", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "convert-alongside",
    })
    await using library = await createTestLibrary("audio-rerun-drift")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("rerun-drift-b1")
    const originalDir = await canonicalizePath(folder.path)
    await makeMp3(folder.path, "track1.mp3")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const firstJob = await waitForBookJob(book.uuid)
    assert.strictEqual(firstJob.status, "DONE", firstJob.error ?? "(no error)")

    const outputPath = join(originalDir, "track1_transcoded.m4b")
    const firstStat = await stat(outputPath)

    await makeMp3(folder.path, "track1.mp3", 880)

    const job = await enqueueBookTranscode(
      book.uuid,
      transcodeConfig({ strategy: "convert-alongside" }),
    )
    const finished = await waitForJob(job.uuid)
    assert.strictEqual(finished.status, "DONE", finished.error ?? "(no error)")

    assert.strictEqual(
      (await stat(outputPath)).mtimeMs,
      firstStat.mtimeMs,
      "the fast path checks the target encoding, not the source content — " +
        "remove the output to force a rebuild after replacing a source",
    )
  })

  it("a new source file triggers a full alongside rebuild", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "convert-alongside",
    })
    await using library = await createTestLibrary("audio-rerun-newsource")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("rerun-newsource-b1")
    const originalDir = await canonicalizePath(folder.path)
    await makeMp3(folder.path, "track1.mp3")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const firstJob = await waitForBookJob(book.uuid)
    assert.strictEqual(firstJob.status, "DONE", firstJob.error ?? "(no error)")

    const outputPath = join(originalDir, "track1_transcoded.m4b")
    const firstStat = await stat(outputPath)

    await makeMp3(folder.path, "track2.mp3")

    const job = await enqueueBookTranscode(
      book.uuid,
      transcodeConfig({ strategy: "convert-alongside" }),
    )
    const finished = await waitForJob(job.uuid)
    assert.strictEqual(finished.status, "DONE", finished.error ?? "(no error)")

    assert.deepStrictEqual(await visibleFiles(originalDir), [
      "track1.mp3",
      "track1_transcoded.m4b",
      "track2.mp3",
      "track2_transcoded.m4b",
    ])
    assert.notStrictEqual(
      (await stat(outputPath)).mtimeMs,
      firstStat.mtimeMs,
      "the all-or-nothing rebuild rewrites every output",
    )

    const ignorePaths = await getIgnorePaths()
    assert.ok(ignorePaths.includes(join(originalDir, "track2.mp3")))
  })

  it("an alongside re-run with new settings replaces the old outputs", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "convert-alongside",
    })
    await using library = await createTestLibrary("audio-rerun-settings")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("rerun-settings-b1")
    const originalDir = await canonicalizePath(folder.path)
    await makeMp3(folder.path, "track1.mp3")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const firstJob = await waitForBookJob(book.uuid)
    assert.strictEqual(firstJob.status, "DONE", firstJob.error ?? "(no error)")

    const job = await enqueueBookTranscode(
      book.uuid,
      transcodeConfig({ strategy: "convert-alongside", codec: "libmp3lame" }),
    )
    const finished = await waitForJob(job.uuid)
    assert.strictEqual(finished.status, "DONE", finished.error ?? "(no error)")

    assert.deepStrictEqual(await visibleFiles(originalDir), [
      "track1.mp3",
      "track1_transcoded.mp3",
    ])
    assert.strictEqual(
      await exists(join(originalDir, "track1_transcoded.m4b")),
      false,
      "the stale output of the previous settings must be deleted",
    )

    const ignorePaths = await getIgnorePaths()
    assert.ok(ignorePaths.includes(join(originalDir, "track1.mp3")))
    assert.ok(
      !ignorePaths.includes(join(originalDir, "track1_transcoded.mp3")),
      "the output must not carry an ignore rule",
    )
  })

  it("a repeated backup-and-convert run leaves the book untouched", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "backup-and-convert",
    })
    await using library = await createTestLibrary("audio-rerun-inplace")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("rerun-inplace-b1")
    await makeMp3(folder.path, "track1.mp3")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const firstJob = await waitForBookJob(book.uuid)
    assert.strictEqual(firstJob.status, "DONE", firstJob.error ?? "(no error)")

    const backupPath = join(folder.path, ".track1_backup.mp3")
    const outputPath = join(folder.path, "track1.m4b")
    const backupBytes = await readFile(backupPath)
    const outputBytes = await readFile(outputPath)

    const job = await enqueueBookTranscode(
      book.uuid,
      transcodeConfig({ strategy: "backup-and-convert" }),
    )
    const finished = await waitForJob(job.uuid)
    assert.strictEqual(finished.status, "DONE", finished.error ?? "(no error)")

    assert.deepStrictEqual(await listDir(folder.path), [
      ".track1_backup.mp3",
      "track1.m4b",
    ])
    assert.ok(
      (await readFile(backupPath)).equals(backupBytes),
      "the hidden backup must keep holding the true original",
    )
    assert.ok(
      (await readFile(outputPath)).equals(outputBytes),
      "a copied output must be left in place",
    )
  })

  it("transcodes around a zip left in the audiobook directory", async () => {
    using _db = setupTestDb({
      codec: "libopus",
      audioImportStrategy: "replace",
    })
    await using library = await createTestLibrary("audio-zip")

    const root = await canonicalizePath(library.root)
    const folder = await library.createBookFolder("zip-b1")
    await makeMp3(folder.path, "track1.mp3")
    await folder.add("track1.zip", "not really a zip")

    await createImportRule({
      kind: "watch",
      path: root,
      importMode: "reference",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    assert.strictEqual(books.length, 1)
    const book = books[0]
    assert.ok(book)

    const job = await waitForBookJob(book.uuid)
    assert.strictEqual(job.status, "DONE", job.error ?? "(no error)")

    assert.deepStrictEqual(await visibleFiles(folder.path), [
      "track1.m4b",
      "track1.zip",
    ])
    assert.ok(
      (await readFile(join(folder.path, "track1.zip"))).equals(
        Buffer.from("not really a zip"),
      ),
      "the zip must be left alone",
    )

    const tracks = await getAudiobookTracks(book.audiobook!.filepath)
    assert.deepStrictEqual(tracks, [
      join(book.audiobook!.filepath, "track1.m4b"),
    ])
  })
})
