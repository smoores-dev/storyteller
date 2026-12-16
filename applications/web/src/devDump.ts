import { createReadStream, createWriteStream } from "node:fs"
import { readdir, rm, stat } from "node:fs/promises"
import { basename, join, relative, sep } from "node:path"
import { pipeline } from "node:stream/promises"
import { createGzip } from "node:zlib"

import Db from "better-sqlite3"
import { type Kysely, sql } from "kysely"
import { type Pack, pack } from "tar-stream"

import { scratchPath } from "@storyteller/fs"

import { pathBelongsTo } from "@/assets/library/paths"
import { getDefaultSuffix, getSafeFilepathSegment } from "@/assets/paths"
import { snapshotToTempFile, timestamp } from "@/backups"
import { DATABASE_URL } from "@/database/connection"
import { createKyselyDb } from "@/database/factory"
import type { DB } from "@/database/schema"
import { ASSETS_DIR, IMAGES_DIR } from "@/directories"
import { logger } from "@/logging"
import { type UUID } from "@/uuid"
import { getCurrentVersion } from "@/versions"

export type DevDumpInfo = {
  path: string
  filename: string
  size: number
}

type DumpEntry =
  | { kind: "file"; tarName: string; sourcePath: string }
  | { kind: "directory"; tarName: string; sourcePath: string }

type FormatTable = "ebook" | "audiobook" | "readaloud"

type Internalization = {
  table: FormatTable
  bookUuid: UUID
  filepath: string
}

type DumpContents = {
  entries: DumpEntry[]
  internalizations: Internalization[]
  assetDirUpdates: Map<UUID, string>
}

async function exist(path: string) {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

function assetsTarName(assetsDir: string, filepath: string) {
  return `assets/${relative(assetsDir, filepath).split(sep).join("/")}`
}

async function selectRecentBooks(db: Kysely<DB>, bookCount: number) {
  const books = await db
    .selectFrom("book")
    .select(["uuid", "title", "assetDir"])
    .orderBy("createdAt", "desc")
    .orderBy(sql`book.rowid`, "desc")
    .limit(bookCount)
    .execute()

  const selectedUuids = new Set(books.map((book) => book.uuid))

  const toFilepathMap = (
    rows: { bookUuid: UUID; filepath: string | null }[],
  ): Map<UUID, string> =>
    new Map(
      rows
        .filter(
          (row): row is { bookUuid: UUID; filepath: string } =>
            row.filepath !== null && selectedUuids.has(row.bookUuid),
        )
        .map((row) => [row.bookUuid, row.filepath]),
    )

  const ebookRows = await db
    .selectFrom("ebook")
    .innerJoin("book", "book.uuid", "ebook.bookUuid")
    .select(["ebook.bookUuid", "ebook.filepath"])
    .orderBy("book.createdAt", "desc")
    .orderBy(sql`book.rowid`, "desc")
    .limit(bookCount)
    .execute()
  const audiobookRows = await db
    .selectFrom("audiobook")
    .innerJoin("book", "book.uuid", "audiobook.bookUuid")
    .select(["audiobook.bookUuid", "audiobook.filepath"])
    .orderBy("book.createdAt", "desc")
    .orderBy(sql`book.rowid`, "desc")
    .limit(bookCount)
    .execute()
  const readaloudRows = await db
    .selectFrom("readaloud")
    .innerJoin("book", "book.uuid", "readaloud.bookUuid")
    .select(["readaloud.bookUuid", "readaloud.filepath"])
    .orderBy("book.createdAt", "desc")
    .orderBy(sql`book.rowid`, "desc")
    .limit(bookCount)
    .execute()

  return {
    books,
    ebookFilepaths: toFilepathMap(ebookRows),
    audiobookFilepaths: toFilepathMap(audiobookRows),
    readaloudFilepaths: toFilepathMap(readaloudRows),
  }
}

async function collectDumpContents(
  db: Kysely<DB>,
  bookCount: number,
  assetsDir: string,
): Promise<DumpContents> {
  const { books, ebookFilepaths, audiobookFilepaths, readaloudFilepaths } =
    await selectRecentBooks(db, bookCount)

  const claimedRows = await db
    .selectFrom("book")
    .select("assetDir")
    .where("assetDir", "!=", "")
    .execute()
  const claimedAssetDirs = new Set(claimedRows.map((row) => row.assetDir))

  const entries: DumpEntry[] = []
  const internalizations: Internalization[] = []
  const assetDirUpdates = new Map<UUID, string>()

  for (const book of books) {
    let reservedDir: string | null = null

    const reserveInternalDir = (): string => {
      if (book.assetDir) return book.assetDir
      if (reservedDir) return reservedDir

      const desired = getSafeFilepathSegment(book.title)
      reservedDir = claimedAssetDirs.has(desired)
        ? getSafeFilepathSegment(book.title, getDefaultSuffix(book.uuid))
        : desired
      claimedAssetDirs.add(reservedDir)
      assetDirUpdates.set(book.uuid, reservedDir)
      return reservedDir
    }

    const addInternalized = (
      table: FormatTable,
      kind: "file" | "directory",
      sourcePath: string,
      subdir: string,
      filename?: string,
    ) => {
      const dir = reserveInternalDir()
      const tarRelativePath = filename ? `${subdir}/${filename}` : subdir
      entries.push({
        kind,
        tarName: `assets/${dir}/${tarRelativePath}`,
        sourcePath,
      })
      internalizations.push({
        table,
        bookUuid: book.uuid,
        filepath: join(assetsDir, dir, tarRelativePath),
      })
    }

    const addFormat = async (
      table: FormatTable,
      filepath: string | undefined,
      kind: "file" | "directory",
      subdir: string,
    ) => {
      if (!filepath || !(await exist(filepath))) return

      if (pathBelongsTo(assetsDir, filepath)) {
        entries.push({
          kind,
          tarName: assetsTarName(assetsDir, filepath),
          sourcePath: filepath,
        })
        return
      }

      addInternalized(
        table,
        kind,
        filepath,
        subdir,
        kind === "file"
          ? getSafeFilepathSegment(book.title, ".epub")
          : undefined,
      )
    }

    await addFormat("ebook", ebookFilepaths.get(book.uuid), "file", "text")
    await addFormat(
      "audiobook",
      audiobookFilepaths.get(book.uuid),
      "directory",
      "audio",
    )
    await addFormat(
      "readaloud",
      readaloudFilepaths.get(book.uuid),
      "file",
      "aligned",
    )

    const bookDir = book.assetDir || getSafeFilepathSegment(book.title)
    for (const subdir of ["transcoded audio", "emissions"]) {
      const sourcePath = join(assetsDir, bookDir, subdir)
      if (await exist(sourcePath)) {
        entries.push({
          kind: "directory",
          tarName: `assets/${bookDir}/${subdir}`,
          sourcePath,
        })
      }
    }
  }

  return { entries, internalizations, assetDirUpdates }
}

async function applyInternalizations(
  db: Kysely<DB>,
  { internalizations, assetDirUpdates }: DumpContents,
) {
  const updateFilepath = async (
    trx: Kysely<DB>,
    table: FormatTable,
    bookUuid: UUID,
    filepath: string,
  ) => {
    if (table === "ebook") {
      await trx
        .updateTable("ebook")
        .set({ filepath })
        .where("bookUuid", "=", bookUuid)
        .execute()
    } else if (table === "audiobook") {
      await trx
        .updateTable("audiobook")
        .set({ filepath })
        .where("bookUuid", "=", bookUuid)
        .execute()
    } else {
      await trx
        .updateTable("readaloud")
        .set({ filepath })
        .where("bookUuid", "=", bookUuid)
        .execute()
    }
  }

  await db.transaction().execute(async (trx) => {
    for (const { table, bookUuid, filepath } of internalizations) {
      await updateFilepath(trx, table, bookUuid, filepath)
    }
    for (const [uuid, assetDir] of assetDirUpdates) {
      await trx
        .updateTable("book")
        .set({ assetDir })
        .where("uuid", "=", uuid)
        .execute()
    }
  })
}

async function addFileEntry(
  archive: Pack,
  tarName: string,
  sourcePath: string,
) {
  const stats = await stat(sourcePath)
  if (!stats.isFile()) return

  await new Promise<void>((resolve, reject) => {
    const entry = archive.entry(
      {
        name: tarName,
        size: stats.size,
        mode: stats.mode & 0o777,
        mtime: stats.mtime,
      },
      (error) => {
        if (error) reject(error)
        else resolve()
      },
    )
    const source = createReadStream(sourcePath)
    source.on("error", reject)
    source.pipe(entry)
  })
}

async function addDirectoryEntry(
  archive: Pack,
  tarName: string,
  stats: { mode: number; mtime: Date },
) {
  await new Promise<void>((resolve, reject) => {
    archive.entry(
      {
        name: tarName,
        type: "directory",
        mode: stats.mode & 0o777 || 0o755,
        mtime: stats.mtime,
      },
      (error) => {
        if (error) reject(error)
        else resolve()
      },
    )
  })
}

async function addDirectoryTree(
  archive: Pack,
  tarName: string,
  sourcePath: string,
) {
  const stats = await stat(sourcePath)
  if (!stats.isDirectory()) return

  await addDirectoryEntry(archive, tarName, stats)

  const children = await readdir(sourcePath, { withFileTypes: true })
  for (const child of children) {
    const childTarName = `${tarName}/${child.name}`
    const childPath = join(sourcePath, child.name)
    if (child.isDirectory()) {
      await addDirectoryTree(archive, childTarName, childPath)
    } else if (child.isFile()) {
      await addFileEntry(archive, childTarName, childPath)
    }
  }
}

async function writeTarball(
  destPath: string,
  entries: DumpEntry[],
): Promise<number> {
  const archive = pack()
  const gzip = createGzip()
  const output = createWriteStream(destPath)
  const done = pipeline(archive, gzip, output)
  done.catch(() => {})

  try {
    for (const entry of entries) {
      if (entry.kind === "file") {
        await addFileEntry(archive, entry.tarName, entry.sourcePath)
      } else {
        await addDirectoryTree(archive, entry.tarName, entry.sourcePath)
      }
    }
    archive.finalize()
    await done
  } catch (error) {
    archive.destroy()
    await rm(destPath, { force: true }).catch(() => {})
    throw error
  }

  const { size } = await stat(destPath)
  return size
}

async function collectAndApplyInternalizations(
  dbSnapshotPath: string,
  bookCount: number,
  assetsDir: string,
): Promise<DumpContents> {
  const sqlite = new Db(dbSnapshotPath)
  const db = createKyselyDb(sqlite)
  try {
    const contents = await collectDumpContents(db, bookCount, assetsDir)
    await applyInternalizations(db, contents)
    return contents
  } finally {
    sqlite.close()
  }
}

export async function buildDevDump({
  dbSnapshotPath,
  bookCount,
  destPath,
  assetsDir = ASSETS_DIR,
  imagesDir = IMAGES_DIR,
}: {
  dbSnapshotPath: string
  bookCount: number
  destPath: string
  assetsDir?: string
  imagesDir?: string
}): Promise<number> {
  const contents = await collectAndApplyInternalizations(
    dbSnapshotPath,
    bookCount,
    assetsDir,
  )

  const entries: DumpEntry[] = [
    {
      kind: "file",
      tarName: basename(DATABASE_URL),
      sourcePath: dbSnapshotPath,
    },
    ...contents.entries,
  ]

  if (await exist(imagesDir)) {
    entries.push({
      kind: "directory",
      tarName: "images",
      sourcePath: imagesDir,
    })
  }

  return await writeTarball(destPath, entries)
}

export async function createDevDump(bookCount: number): Promise<DevDumpInfo> {
  const dbSnapshotPath = await snapshotToTempFile()
  const tarballPath = scratchPath(
    `storyteller-dev-dump-${process.pid}-${timestamp()}.tar.gz`,
  )

  try {
    const size = await buildDevDump({
      dbSnapshotPath,
      bookCount,
      destPath: tarballPath,
    })
    logger.info(
      `Created development dump (${bookCount} book${bookCount === 1 ? "" : "s"}): ${tarballPath}`,
    )
    return {
      path: tarballPath,
      filename: `storyteller-dev-dump-${getCurrentVersion()}-${timestamp()}.tar.gz`,
      size,
    }
  } catch (error) {
    await rm(tarballPath, { force: true })
    throw error
  } finally {
    await rm(dbSnapshotPath, { force: true })
  }
}
