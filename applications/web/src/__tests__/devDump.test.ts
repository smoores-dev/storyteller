import assert from "node:assert"
import { createReadStream } from "node:fs"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { createUnzip } from "node:zlib"

import Database from "better-sqlite3"
import { extract } from "tar-stream"
import { afterEach, beforeEach, describe, it } from "vitest"

import { getDefaultSuffix, getSafeFilepathSegment } from "@/assets/paths"
import { buildDevDump } from "@/devDump"
import { type UUID } from "@/uuid"

import { setupTestDb, type TestDbContext } from "./harness/testDb"

type SeedBook = {
  title: string
  assetDir?: string
  createdAt: string
  ebook?: string
  audiobook?: string
  readaloud?: string
}

function seedBook(ctx: TestDbContext, book: SeedBook) {
  const { uuid } = ctx.sqlite
    .prepare(
      `insert into book (title, asset_dir, created_at) values (?, ?, ?) returning uuid`,
    )
    .get(book.title, book.assetDir ?? "", book.createdAt) as { uuid: UUID }

  if (book.ebook) {
    ctx.sqlite
      .prepare(`insert into ebook (book_uuid, filepath) values (?, ?)`)
      .run(uuid, book.ebook)
  }
  if (book.audiobook) {
    ctx.sqlite
      .prepare(`insert into audiobook (book_uuid, filepath) values (?, ?)`)
      .run(uuid, book.audiobook)
  }
  if (book.readaloud) {
    ctx.sqlite
      .prepare(`insert into readaloud (book_uuid, filepath) values (?, ?)`)
      .run(uuid, book.readaloud)
  }

  return uuid
}

async function writeSourceFile(path: string, contents: string) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, contents)
}

async function extractTarball(path: string) {
  const files = new Map<string, Buffer>()

  await new Promise<void>((resolve, reject) => {
    const extractor = extract()

    extractor.on("entry", (header, stream, next) => {
      if (header.type === "directory") {
        stream.on("end", next)
        stream.resume()
        return
      }
      const chunks: Buffer[] = []
      stream.on("data", (chunk: Buffer) => {
        chunks.push(chunk)
      })
      stream.on("error", reject)
      stream.on("end", () => {
        files.set(header.name, Buffer.concat(chunks))
        next()
      })
    })

    extractor.on("error", reject)
    extractor.on("finish", () => {
      resolve()
    })

    createReadStream(path)
      .on("error", reject)
      .pipe(createUnzip())
      .on("error", reject)
      .pipe(extractor)
  })

  return files
}

describe("devDump", () => {
  let ctx: TestDbContext
  let tempRoot: string
  let assetsDir: string
  let imagesDir: string

  beforeEach(async () => {
    ctx = setupTestDb()
    tempRoot = await mkdtemp(join(tmpdir(), "storyteller-dev-dump-"))
    assetsDir = join(tempRoot, "assets")
    imagesDir = join(tempRoot, "images")
    await mkdir(assetsDir, { recursive: true })
  })

  afterEach(async () => {
    ctx[Symbol.dispose]()
    await rm(tempRoot, { recursive: true, force: true })
  })

  async function dump(bookCount: number) {
    const snapshotPath = join(tempRoot, "snapshot.db")
    await ctx.sqlite.backup(snapshotPath)

    const destPath = join(tempRoot, "dump.tar.gz")
    await buildDevDump({
      dbSnapshotPath: snapshotPath,
      bookCount,
      destPath,
      assetsDir,
      imagesDir,
    })

    return await extractTarball(destPath)
  }

  async function readDumpedDatabase(files: Map<string, Buffer>) {
    const dbBuffer = files.get("storyteller.db")
    assert.ok(dbBuffer, "the dump should contain the database")

    const dbPath = join(tempRoot, "dumped.db")
    await writeFile(dbPath, dbBuffer)

    const dumped = new Database(dbPath, { readonly: true })
    return {
      query: <T>(sql: string) => dumped.prepare(sql).all() as T[],
      close: () => dumped.close(),
    }
  }

  it("includes the most recently added books, their caches, and images", async () => {
    const newBookDir = getSafeFilepathSegment("New Book")
    const midBookDir = getSafeFilepathSegment("Middle Book")
    const oldBookDir = getSafeFilepathSegment("Old Book")

    await writeSourceFile(
      join(assetsDir, newBookDir, "text", "New Book.epub"),
      "new-epub",
    )
    await writeSourceFile(
      join(assetsDir, newBookDir, "aligned", "New Book.epub"),
      "new-readaloud",
    )
    await writeSourceFile(
      join(assetsDir, newBookDir, "transcoded audio", "0001.m4a"),
      "new-audio",
    )
    await writeSourceFile(
      join(assetsDir, newBookDir, "emissions", "emissions.json"),
      "emissions",
    )
    await writeSourceFile(
      join(assetsDir, midBookDir, "audio", "0001.m4a"),
      "mid-audio-1",
    )
    await writeSourceFile(
      join(assetsDir, midBookDir, "audio", "0002.m4a"),
      "mid-audio-2",
    )
    await writeSourceFile(
      join(assetsDir, oldBookDir, "text", "Old Book.epub"),
      "old-epub",
    )
    await writeSourceFile(join(imagesDir, "ab", "cd", "abcdef"), "image-blob")

    seedBook(ctx, {
      title: "New Book",
      assetDir: newBookDir,
      createdAt: "2025-03-01",
      ebook: join(assetsDir, newBookDir, "text", "New Book.epub"),
      readaloud: join(assetsDir, newBookDir, "aligned", "New Book.epub"),
    })
    seedBook(ctx, {
      title: "Middle Book",
      assetDir: midBookDir,
      createdAt: "2025-02-01",
      audiobook: join(assetsDir, midBookDir, "audio"),
    })
    seedBook(ctx, {
      title: "Old Book",
      assetDir: oldBookDir,
      createdAt: "2025-01-01",
      ebook: join(assetsDir, oldBookDir, "text", "Old Book.epub"),
    })

    const files = await dump(2)

    assert.ok(files.has("storyteller.db"))
    assert.equal(
      files.get(`assets/${newBookDir}/text/New Book.epub`)?.toString(),
      "new-epub",
    )
    assert.equal(
      files.get(`assets/${newBookDir}/aligned/New Book.epub`)?.toString(),
      "new-readaloud",
    )
    assert.equal(
      files.get(`assets/${newBookDir}/transcoded audio/0001.m4a`)?.toString(),
      "new-audio",
    )
    assert.equal(
      files.get(`assets/${newBookDir}/emissions/emissions.json`)?.toString(),
      "emissions",
    )
    assert.equal(
      files.get(`assets/${midBookDir}/audio/0001.m4a`)?.toString(),
      "mid-audio-1",
    )
    assert.equal(
      files.get(`assets/${midBookDir}/audio/0002.m4a`)?.toString(),
      "mid-audio-2",
    )
    assert.equal(files.get("images/ab/cd/abcdef")?.toString(), "image-blob")
    assert.ok(!files.has(`assets/${oldBookDir}/text/Old Book.epub`))
  })

  it("internalizes source files outside the assets directory and rewrites the dumped database", async () => {
    const bookDir = getSafeFilepathSegment("Reference Book")
    await writeSourceFile(join(tempRoot, "reference.epub"), "reference-epub")
    await writeSourceFile(
      join(tempRoot, "reference-aligned.epub"),
      "reference-readaloud",
    )

    seedBook(ctx, {
      title: "Reference Book",
      createdAt: "2025-03-01",
      ebook: join(tempRoot, "reference.epub"),
      readaloud: join(tempRoot, "reference-aligned.epub"),
    })

    const files = await dump(1)

    assert.equal(
      files.get(`assets/${bookDir}/text/Reference Book.epub`)?.toString(),
      "reference-epub",
    )
    assert.equal(
      files.get(`assets/${bookDir}/aligned/Reference Book.epub`)?.toString(),
      "reference-readaloud",
    )

    const dumped = await readDumpedDatabase(files)
    try {
      const ebook = dumped.query<{ filepath: string }>(
        `select filepath from ebook`,
      )
      assert.deepEqual(ebook, [
        { filepath: join(assetsDir, bookDir, "text", "Reference Book.epub") },
      ])

      const readaloud = dumped.query<{ filepath: string }>(
        `select filepath from readaloud`,
      )
      assert.deepEqual(readaloud, [
        {
          filepath: join(assetsDir, bookDir, "aligned", "Reference Book.epub"),
        },
      ])

      const books = dumped.query<{ asset_dir: string }>(
        `select asset_dir from book`,
      )
      assert.deepEqual(books, [{ asset_dir: bookDir }])
    } finally {
      dumped.close()
    }
  })

  it("bumps internalized asset directories to a uuid suffix on collision", async () => {
    const existingDir = getSafeFilepathSegment("Same Title")
    await writeSourceFile(join(tempRoot, "reference.epub"), "reference-epub")

    seedBook(ctx, {
      title: "Existing Book",
      assetDir: existingDir,
      createdAt: "2025-03-01",
    })
    const newUuid = seedBook(ctx, {
      title: "Same Title",
      createdAt: "2025-02-01",
      ebook: join(tempRoot, "reference.epub"),
    })

    const files = await dump(2)

    const suffixedDir = getSafeFilepathSegment(
      "Same Title",
      getDefaultSuffix(newUuid),
    )
    assert.equal(
      files.get(`assets/${suffixedDir}/text/Same Title.epub`)?.toString(),
      "reference-epub",
    )
    assert.ok(!files.has(`assets/${existingDir}/text/Same Title.epub`))

    const dumped = await readDumpedDatabase(files)
    try {
      const books = dumped.query<{ title: string; asset_dir: string }>(
        `select title, asset_dir from book order by created_at`,
      )
      assert.deepEqual(books, [
        { title: "Same Title", asset_dir: suffixedDir },
        { title: "Existing Book", asset_dir: existingDir },
      ])
    } finally {
      dumped.close()
    }
  })

  it("leaves books whose files are missing out of the tarball", async () => {
    seedBook(ctx, {
      title: "Ghost Book",
      assetDir: getSafeFilepathSegment("Ghost Book"),
      createdAt: "2025-03-01",
      ebook: join(
        assetsDir,
        getSafeFilepathSegment("Ghost Book"),
        "text",
        "Ghost Book.epub",
      ),
    })

    const files = await dump(1)

    assert.ok(files.has("storyteller.db"))
    assert.ok(![...files.keys()].some((name) => name.includes("Ghost Book")))

    const dumped = await readDumpedDatabase(files)
    try {
      const ebooks = dumped.query<{ filepath: string }>(
        `select filepath from ebook`,
      )
      assert.equal(ebooks.length, 1)
    } finally {
      dumped.close()
    }
  })
})
