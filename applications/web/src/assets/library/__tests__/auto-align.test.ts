import { copyFile } from "node:fs/promises"
import { join } from "node:path"
import { cwd } from "node:process"

import type Piscina from "piscina"
import { describe, expect, it, vi } from "vitest"

import { Epub } from "@storyteller/epub"

import { setupTestDb } from "@/__tests__/harness/testDb"
import { createTestLibrary } from "@/__tests__/harness/testFs"
import { canonicalizePath } from "@/assets/library/scanner/folder"
import { scanLibrary } from "@/assets/library/scanner/scan"
import { getBooks } from "@/database/books"
import { createImportRule } from "@/database/importRules"
import { getJobs } from "@/database/jobs"
import { getSettings, updateSettings } from "@/database/settings"

vi.hoisted(() => {
  globalThis.alignmentPiscina = {
    run: () => Promise.reject(new Error("alignment is stubbed in tests")),
  } as unknown as Piscina
})

const SIGNAL = () => new AbortController().signal

async function setAutoAlign(value: boolean) {
  await updateSettings({ ...(await getSettings()), autoAlign: value })
}

async function alignJobs() {
  const jobs = await getJobs()
  return jobs.filter((job) => job.type === "book_align")
}

async function addReadaloud(folder: string) {
  const filepath = join(folder, "moby-dick (readaloud).epub")
  await copyFile(
    join(cwd(), "src/__fixtures__/books/ebooks/moby-dick/moby-dick.epub"),
    filepath,
  )
  using epub = await Epub.from(filepath)
  const manifest = await epub.getManifest()
  const chapter = Object.values(manifest).find(
    (item) => item.mediaType === "application/xhtml+xml",
  )
  if (!chapter) throw new Error("fixture has no xhtml chapter")
  await epub.addManifestItem(
    { id: "overlay", href: "overlay.smil", mediaType: "application/smil+xml" },
    '<smil xmlns="http://www.w3.org/ns/SMIL" version="3.0"><body/></smil>',
    "utf-8",
  )
  const { id, ...rest } = chapter
  await epub.updateManifestItem(id, { ...rest, mediaOverlay: "overlay" })
  await epub.saveAndClose()
}

async function watch(root: string) {
  await createImportRule({
    kind: "watch",
    path: await canonicalizePath(root),
    importMode: "reference",
  })
}

describe("automatic alignment", () => {
  it("does nothing when the setting is off", async () => {
    using _db = setupTestDb()
    await using library = await createTestLibrary("auto-align-off")
    await library.createBookFolder("book", {
      ebook: "moby-dick",
      audiobook: "moby-dick",
    })
    await watch(library.root)

    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    expect(books).toHaveLength(1)
    expect(books[0]?.ebook).toBeTruthy()
    expect(books[0]?.audiobook).toBeTruthy()
    expect(await alignJobs()).toHaveLength(0)
  })

  it("queues one alignment for a book added with both formats", async () => {
    using _db = setupTestDb()
    await setAutoAlign(true)
    await using library = await createTestLibrary("auto-align-both")
    await library.createBookFolder("book", {
      ebook: "moby-dick",
      audiobook: "moby-dick",
    })
    await watch(library.root)

    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const [book] = await getBooks()
    const jobs = await alignJobs()
    expect(jobs).toHaveLength(1)
    expect(jobs[0]?.bookUuid).toBe(book?.uuid)
  })

  it("queues alignment when the second format is added later", async () => {
    using _db = setupTestDb()
    await setAutoAlign(true)
    await using library = await createTestLibrary("auto-align-second")
    const folder = await library.createBookFolder("book", {
      ebook: "moby-dick",
    })
    await watch(library.root)

    await scanLibrary({ source: "manual", signal: SIGNAL() })
    expect(await alignJobs()).toHaveLength(0)

    await folder.addFixture(".", {
      type: "audiobooks",
      name: "moby-dick",
    })
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    expect(books).toHaveLength(1)
    expect(books[0]?.audiobook).toBeTruthy()
    expect(await alignJobs()).toHaveLength(1)
  })

  it("does not queue a book whose readaloud arrives in the same scan as its second format", async () => {
    using _db = setupTestDb()
    await setAutoAlign(true)
    await using library = await createTestLibrary("auto-align-readaloud-later")
    const folder = await library.createBookFolder("book", {
      audiobook: "moby-dick",
    })
    await watch(library.root)

    await scanLibrary({ source: "manual", signal: SIGNAL() })
    expect(await alignJobs()).toHaveLength(0)

    await folder.addFixture(".", { type: "ebooks", name: "moby-dick" })
    await addReadaloud(folder.path)
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    expect(books).toHaveLength(1)
    expect(books[0]?.ebook).toBeTruthy()
    expect(books[0]?.readaloud).toBeTruthy()
    expect(await alignJobs()).toHaveLength(0)
  })

  it("does not queue a book whose readaloud is in the same folder", async () => {
    using _db = setupTestDb()
    await setAutoAlign(true)
    await using library = await createTestLibrary("auto-align-readaloud")
    const folder = await library.createBookFolder("book", {
      ebook: "moby-dick",
      audiobook: "moby-dick",
    })
    await addReadaloud(folder.path)
    await watch(library.root)

    await scanLibrary({ source: "manual", signal: SIGNAL() })

    const books = await getBooks()
    expect(books).toHaveLength(1)
    expect(books[0]?.readaloud).toBeTruthy()
    expect(await alignJobs()).toHaveLength(0)
  })

  it("does not queue existing books when the setting is turned on later", async () => {
    using _db = setupTestDb()
    await using library = await createTestLibrary("auto-align-existing")
    await library.createBookFolder("book", {
      ebook: "moby-dick",
      audiobook: "moby-dick",
    })
    await watch(library.root)

    await scanLibrary({ source: "manual", signal: SIGNAL() })
    await setAutoAlign(true)
    await scanLibrary({ source: "manual", signal: SIGNAL() })

    expect(await alignJobs()).toHaveLength(0)
  })
})
