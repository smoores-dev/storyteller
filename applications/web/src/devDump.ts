import { rm, stat } from "node:fs/promises"
import { join, relative, sep } from "node:path"

import Db from "better-sqlite3"
import { type Kysely, sql } from "kysely"

import { pathBelongsTo } from "@/assets/library/paths"
import { getDefaultSuffix, getSafeFilepathSegment } from "@/assets/paths"
import { addDirectory, addFile, createZip, endZip } from "@/assets/zip"
import { snapshotToTempFile, timestamp } from "@/backups"
import { createKyselyDb } from "@/database/factory"
import type { DB } from "@/database/schema"
import { ASSETS_DIR, IMAGES_DIR } from "@/directories"
import { logger } from "@/logging"
import { type UUID } from "@/uuid"
import { getCurrentVersion } from "@/versions"

type DumpEntry = {
  kind: "file" | "directory"
  name: string
  sourcePath: string
}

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

function assetsZipName(assetsDir: string, filepath: string) {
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
      if (book.assetDir) {
        return book.assetDir
      }

      if (reservedDir) {
        return reservedDir
      }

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
      const relativePath = filename ? `${subdir}/${filename}` : subdir
      entries.push({
        kind,
        name: `assets/${dir}/${relativePath}`,
        sourcePath,
      })
      internalizations.push({
        table,
        bookUuid: book.uuid,
        filepath: join(assetsDir, dir, relativePath),
      })
    }

    const addFormat = async (
      table: FormatTable,
      filepath: string | undefined,
      kind: "file" | "directory",
      subdir: string,
    ) => {
      if (!filepath || !(await exist(filepath))) {
        return
      }

      if (pathBelongsTo(assetsDir, filepath)) {
        entries.push({
          kind,
          name: assetsZipName(assetsDir, filepath),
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
          name: `assets/${bookDir}/${subdir}`,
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
  assetsDir = ASSETS_DIR,
  imagesDir = IMAGES_DIR,
}: {
  dbSnapshotPath: string
  bookCount: number
  assetsDir?: string
  imagesDir?: string
}) {
  const contents = await collectAndApplyInternalizations(
    dbSnapshotPath,
    bookCount,
    assetsDir,
  )

  const zipfile = createZip({
    name: "dev-dump.json",
    data: JSON.stringify(
      {
        storytellerVersion: getCurrentVersion(),
        createdAt: new Date().toISOString(),
        assetsDir,
      },
      null,
      2,
    ),
  })

  await addFile(zipfile, dbSnapshotPath, "storyteller.db")
  for (const { kind, name, sourcePath } of contents.entries) {
    if (kind === "file") {
      await addFile(zipfile, sourcePath, name)
    } else {
      await addDirectory(zipfile, sourcePath, name)
    }
  }

  await addDirectory(zipfile, imagesDir, "images")

  return endZip(zipfile)
}

export async function createDevDump(bookCount: number) {
  logger.info({ msg: "Creating development dump", bookCount })
  const dbSnapshotPath = await snapshotToTempFile()
  const removeSnapshot = () => rm(dbSnapshotPath, { force: true })

  try {
    const zip = await buildDevDump({ dbSnapshotPath, bookCount })
    logger.info({ msg: "Sending development dump", size: zip.size })
    zip.stream.once("error", (err) => {
      logger.error({ msg: "Development dump failed while sending", err })
    })
    zip.stream.once("close", () => {
      if (zip.stream.readableEnded) {
        logger.info({ msg: "Sent development dump" })
      } else {
        logger.warn({ msg: "Development dump was not fully sent" })
      }

      void removeSnapshot()
    })
    return {
      ...zip,
      filename: `storyteller-dev-dump-${getCurrentVersion()}-${timestamp()}.zip`,
    }
  } catch (err) {
    logger.error({ msg: "Failed to create development dump", err })
    await removeSnapshot()
    throw err
  }
}
