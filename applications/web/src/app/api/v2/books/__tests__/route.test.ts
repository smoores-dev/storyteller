import { randomUUID } from "node:crypto"
import { cp, mkdir, readFile, readdir, rm, stat } from "node:fs/promises"
import { dirname, join } from "node:path"

import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { Epub } from "@storyteller/epub"

import {
  type TestDbContext,
  seedUser,
  setupTestDb,
} from "@/__tests__/harness/testDb"
import { type TestLibrary, createTestLibrary } from "@/__tests__/harness/testFs"
import { type ImportedBook, POST } from "@/app/api/v2/books/route"
import { getBook, getBooks } from "@/database/books"
import { type ImportMode } from "@/database/settingsTypes"
import { ASSETS_DIR } from "@/directories"
import { type UUID } from "@/uuid"

const session = vi.hoisted(() => ({ userId: "" }))

vi.mock("@/auth/auth", () => ({
  withHasPermission:
    () =>
    (handler: (request: NextRequest, context: unknown) => unknown) =>
    (request: NextRequest, context: unknown) =>
      handler(
        Object.assign(request, { auth: { user: { id: session.userId } } }),
        context,
      ),
}))

const EPUB = "moby-dick.epub"
const READALOUD = "moby-dick-aligned.epub"
const TRACKS = [
  "mobydick_001_002_melville.mp3",
  "mobydick_001_003_melville.mp3",
]

let ctx!: TestDbContext
let library!: TestLibrary

beforeEach(async () => {
  await rm(ASSETS_DIR, { recursive: true, force: true })
  ctx = setupTestDb()
  session.userId = randomUUID()
  seedUser(ctx, session.userId as UUID)
  library = await createTestLibrary("import-from-paths")
})

afterEach(async () => {
  await library[Symbol.asyncDispose]()
  ctx[Symbol.dispose]()
})

async function addAlignedCopy(folder: string) {
  const path = join(folder, READALOUD)
  await cp(join(folder, EPUB), path)

  using epub = await Epub.from(path)
  const chapter = Object.values(await epub.getManifest()).find(
    (item) => item.mediaType === "application/xhtml+xml",
  )
  if (!chapter) {
    throw new Error("fixture has no xhtml chapter")
  }

  await epub.addManifestItem(
    { id: "overlay", href: "overlay.smil", mediaType: "application/smil+xml" },
    '<smil xmlns="http://www.w3.org/ns/SMIL" version="3.0"><body/></smil>',
    "utf-8",
  )
  await epub.updateManifestItem(chapter.id, {
    ...chapter,
    mediaOverlay: "overlay",
  })
  await epub.saveAndClose()
}

function postPaths(paths: string[], importMode: ImportMode) {
  return POST(
    new NextRequest("http://localhost/api/v2/books", {
      method: "POST",
      body: JSON.stringify({ paths, importMode }),
    }),
    { params: Promise.resolve({}) },
  )
}

async function importPaths(paths: string[], importMode: ImportMode) {
  const response = await postPaths(paths, importMode)
  expect(response?.status).toBe(200)
  return (await response?.json()) as ImportedBook
}

async function expectOneBookWithBothFormats(imported: ImportedBook) {
  const books = await getBooks()
  expect(books.map((book) => book.uuid)).toEqual([imported.uuid])

  const [book] = books
  const ebook = book?.ebook?.filepath
  const audiobook = book?.audiobook?.filepath
  expect(imported.ebook?.filepath).toBe(ebook)
  expect(imported.audiobook?.filepath).toBe(audiobook)
  expect((await stat(ebook ?? "")).isFile()).toBe(true)
  expect(await readdir(audiobook ?? "")).toEqual(expect.arrayContaining(TRACKS))
}

describe("POST /api/v2/books", () => {
  it.each<ImportMode>(["copy", "move", "hardlink", "reference"])(
    "puts an ebook and the audio in its subfolder in one book (%s)",
    async (importMode) => {
      const folder = await library.createBookFolder("Moby Dick", {
        ebook: "moby-dick",
      })
      const audio = await folder.addFixture("audio", {
        type: "audiobooks",
        name: "moby-dick",
      })

      const book = await importPaths(
        [join(folder.path, EPUB), ...TRACKS.map((track) => join(audio, track))],
        importMode,
      )

      await expectOneBookWithBothFormats(book)
    },
  )

  it("puts an ebook and audio from unrelated folders in one book", async () => {
    const ebooks = await library.createBookFolder("ebooks", {
      ebook: "moby-dick",
    })
    const audiobooks = await library.createBookFolder("audiobooks", {
      audiobook: "moby-dick",
    })

    const book = await importPaths(
      [
        ...TRACKS.map((track) => join(audiobooks.path, track)),
        join(ebooks.path, EPUB),
      ],
      "copy",
    )

    await expectOneBookWithBothFormats(book)
  })

  it("puts an ebook and audio from the same folder in one book", async () => {
    const folder = await library.createBookFolder("Moby Dick", {
      ebook: "moby-dick",
      audiobook: "moby-dick",
    })

    const book = await importPaths(
      [EPUB, ...TRACKS].map((file) => join(folder.path, file)),
      "copy",
    )

    await expectOneBookWithBothFormats(book)
  })

  it("gives a moved ebook its cover and manifest right away", async () => {
    const folder = await library.createBookFolder("Moby Dick", {
      ebook: "moby-dick",
    })

    const { uuid } = await importPaths([join(folder.path, EPUB)], "move")

    const book = await getBook(uuid)
    expect(book?.ebook?.manifest).toBeTruthy()
    expect(book?.ebook?.cover).toBeTruthy()
    await folder.expectFiles([])
  })

  it.each<ImportMode>(["copy", "move", "hardlink", "reference"])(
    "keeps an ebook and its aligned version apart in one book (%s)",
    async (importMode) => {
      const folder = await library.createBookFolder("Moby Dick", {
        ebook: "moby-dick",
      })
      await addAlignedCopy(folder.path)
      const plain = await readFile(join(folder.path, EPUB))
      const aligned = await readFile(join(folder.path, READALOUD))

      const { uuid } = await importPaths(
        [EPUB, READALOUD].map((file) => join(folder.path, file)),
        importMode,
      )

      const book = await getBook(uuid)
      const ebook = await readFile(book?.ebook?.filepath ?? "")
      const readaloud = await readFile(book?.readaloud?.filepath ?? "")
      expect(ebook.equals(plain)).toBe(true)
      expect(readaloud.equals(aligned)).toBe(true)
    },
  )

  it.each([
    ["the same folder", "first"],
    ["different folders", "second"],
  ])(
    "refuses two ebooks from %s and leaves them in place",
    async (_, secondFolder) => {
      const first = await library.createBookFolder("first", {
        ebook: "moby-dick",
      })
      const second = join(library.root, secondFolder, "other.epub")
      await mkdir(dirname(second), { recursive: true })
      await cp(join(first.path, EPUB), second)
      const paths = [join(first.path, EPUB), second]

      const response = await postPaths(paths, "move")

      expect(response?.status).toBe(405)
      expect(await response?.json()).toEqual({
        message: expect.stringContaining("other.epub") as string,
      })
      expect(await getBooks()).toEqual([])
      for (const path of paths) {
        expect((await stat(path)).isFile()).toBe(true)
      }
    },
  )

  it("names the audio it could not read and leaves it out of the book", async () => {
    const folder = await library.createBookFolder("Half", {
      ebook: "moby-dick",
    })
    const broken = await folder.add("audio/broken.m4b", "not audio")

    const book = await importPaths([join(folder.path, EPUB), broken], "move")

    expect(book.importFailures).toEqual([
      {
        path: broken,
        reason: "This does not look like a working audio file",
      },
    ])
    expect((await getBook(book.uuid))?.audiobook).toBeNull()
    expect((await stat(broken)).isFile()).toBe(true)
  })

  it.each<ImportMode>(["copy", "reference"])(
    "names the ebook it could not read next to good audio (%s)",
    async (importMode) => {
      const folder = await library.createBookFolder("Half", {
        audiobook: "moby-dick",
      })
      const broken = await folder.add("broken.epub", "not an epub")

      const book = await importPaths(
        [broken, ...TRACKS.map((track) => join(folder.path, track))],
        importMode,
      )

      expect(book.importFailures).toEqual([
        {
          path: broken,
          reason: expect.stringContaining(
            "Could not open this ebook",
          ) as string,
        },
      ])
      expect(book.audiobook).toBeTruthy()
      expect(book.ebook).toBeNull()
    },
  )

  it("says which file is already in the library", async () => {
    const folder = await library.createBookFolder("Moby Dick", {
      ebook: "moby-dick",
    })
    const path = join(folder.path, EPUB)
    await importPaths([path], "reference")

    const response = await postPaths([path], "reference")

    expect(response?.status).toBe(405)
    expect(await response?.json()).toEqual({
      message: expect.stringMatching(/moby-dick\.epub.*already/i) as string,
    })
    expect(await getBooks()).toHaveLength(1)
  })
})
