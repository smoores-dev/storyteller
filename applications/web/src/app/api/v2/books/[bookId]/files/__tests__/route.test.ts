import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import {
  type FileHandle,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"

import { NextRequest } from "next/server"
import {
  type MockInstance,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import { fromBuffer } from "yauzl"
import { ZipFile } from "yazl"

import { Epub } from "@storyteller/epub"

import {
  type TestDbContext,
  seedBooks,
  setupTestDb,
} from "@/__tests__/harness/testDb"
import { GET } from "@/app/api/v2/books/[bookId]/files/route"
import { extractZip } from "@/assets/zip"
import { getBook } from "@/database/books"
import { type UUID } from "@/uuid"

const { afterTasks, openedFiles } = vi.hoisted(() => ({
  afterTasks: [] as (() => unknown)[],
  openedFiles: [] as FileHandle[],
}))

// `after` only works inside a real Next.js request, so collect its callbacks
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => unknown) => {
    afterTasks.push(task)
  },
}))

vi.mock("node:fs/promises", async (importOriginal) => {
  const fs = await importOriginal<typeof import("node:fs/promises")>()
  return {
    ...fs,
    open: async (...args: Parameters<typeof fs.open>) => {
      const file = await fs.open(...args)
      openedFiles.push(file)
      return file
    },
  }
})

const execFileAsync = promisify(execFile)

const FIXTURE = join(
  import.meta.dirname,
  "../../../../../../../__fixtures__/mpeg4/MobyDickOrTheWhalePart1_librivox.m4b",
)

let ctx!: TestDbContext
let token!: string
let root!: string
let audioDir!: string
let exit!: MockInstance<typeof process.exit>

beforeEach(async () => {
  vi.restoreAllMocks()
  exit = vi.spyOn(process, "exit").mockReturnValue(undefined as never)
  afterTasks.length = 0
  openedFiles.length = 0
  ctx = setupTestDb()

  const permission = await ctx.db
    .insertInto("userPermission")
    .values({ bookRead: true })
    .returning("uuid as uuid")
    .executeTakeFirstOrThrow()
  const user = await ctx.db
    .insertInto("user")
    .values({
      username: "reader",
      name: "reader",
      email: "reader@example.com",
      userPermissionUuid: permission.uuid,
    })
    .returning("id as id")
    .executeTakeFirstOrThrow()
  token = randomUUID()
  await ctx.db
    .insertInto("session")
    .values({
      userId: user.id,
      sessionToken: token,
      expires: new Date(Date.now() + 60_000),
    })
    .execute()

  root = await mkdtemp(join(tmpdir(), "storyteller-files-route-"))
  vi.stubEnv("STORYTELLER_SCRATCH_DIR", root)
  audioDir = join(root, "audio")
  await mkdir(audioDir)
})

afterEach(async () => {
  ctx[Symbol.dispose]()
  await rm(root, { recursive: true, force: true })
  expect(exit).not.toHaveBeenCalled()
})

function seed(files: { audiobook?: string; ebook?: string }) {
  return seedBooks(ctx, [{ title: "Moby Dick", ...files }])[0] as UUID
}

async function download(
  bookUuid: UUID,
  format: string,
  { range, signal }: { range?: string; signal?: AbortSignal } = {},
) {
  const response = await GET(
    new NextRequest(
      `http://localhost/api/v2/books/${bookUuid}/files?format=${format}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          ...(range && { Range: range }),
        },
        ...(signal && { signal }),
      },
    ),
    { params: Promise.resolve({ bookId: bookUuid }) },
  )
  for (const task of afterTasks) await task()
  return response as Response
}

async function isAudiobookMissing(bookUuid: UUID) {
  return (await getBook(bookUuid))?.audiobook?.missing
}

function zipEntryNames(data: Buffer) {
  return new Promise<string[]>((resolve, reject) => {
    fromBuffer(data, (err, zip) => {
      if (err) {
        reject(err)
        return
      }
      const names: string[] = []
      zip.on("entry", (entry: { fileName: string }) => {
        names.push(entry.fileName)
      })
      zip.on("end", () => {
        resolve(names)
      })
      zip.on("error", reject)
    })
  })
}

describe("GET /api/v2/books/:bookId/files", () => {
  it("downloads a single-file audiobook as the file itself", async () => {
    await copyFile(FIXTURE, join(audioDir, "book.m4b"))
    const bookUuid = seed({ audiobook: audioDir })

    const response = await download(bookUuid, "audiobook")

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("audio/mp4")
    const body = Buffer.from(await response.arrayBuffer())
    expect(body.equals(await readFile(FIXTURE))).toBe(true)
    expect(await isAudiobookMissing(bookUuid)).toBe(false)
  })

  it("downloads a multi-file audiobook as a zip", async () => {
    await copyFile(FIXTURE, join(audioDir, "part1.m4b"))
    await copyFile(FIXTURE, join(audioDir, "part2.m4b"))
    const bookUuid = seed({ audiobook: audioDir })

    const response = await download(bookUuid, "audiobook")

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("application/zip")
    const body = Buffer.from(await response.arrayBuffer())
    expect(await zipEntryNames(body)).toEqual(["part1.m4b", "part2.m4b"])
  })

  it("downloads an audiobook package with the identifier of the ebook", async () => {
    for (const name of ["part1.mp3", "part2.mp3"]) {
      await execFileAsync("ffmpeg", [
        "-nostdin",
        "-f",
        "lavfi",
        "-i",
        "sine=duration=1",
        "-c:a",
        "libmp3lame",
        join(audioDir, name),
      ])
    }

    const ebook = join(root, "book.epub")
    using epub = await Epub.create(ebook, {
      title: "Moby Dick",
      language: new Intl.Locale("en"),
      identifier: "urn:isbn:9780142437247",
    })
    await epub.saveAndClose()
    const bookUuid = seed({ audiobook: audioDir, ebook })

    const response = await download(bookUuid, "audiobook-rpf")

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe(
      "application/audiobook+zip",
    )
    const body = Buffer.from(await response.arrayBuffer())
    expect(await zipEntryNames(body)).toEqual([
      "part1.mp3",
      "part2.mp3",
      "manifest.audiobook-manifest",
      "manifest.json",
    ])
    await writeFile(join(root, "package.zip"), body)
    await extractZip(join(root, "package.zip"), join(root, "package"))
    expect(await readFile(join(root, "package/part2.mp3"))).toEqual(
      await readFile(join(audioDir, "part2.mp3")),
    )
    expect(
      JSON.parse(await readFile(join(root, "package/manifest.json"), "utf-8")),
    ).toMatchObject({
      metadata: { identifier: "urn:isbn:9780142437247" },
      readingOrder: [{ href: "part1.mp3" }, { href: "part2.mp3" }],
    })
  })

  it.each([
    ["bytes=2-5", 206, "bytes 2-5/10", "2345"],
    ["bytes=7-", 206, "bytes 7-9/10", "789"],
    ["bytes=7-18446744073709551615", 206, "bytes 7-9/10", "789"],
    ["bytes=5-2", 416, "bytes */10", ""],
    ["bytes=10-", 416, "bytes */10", ""],
  ])("answers %s with %i", async (range, status, contentRange, body) => {
    const ebook = join(root, "book.epub")
    await writeFile(ebook, "0123456789")
    const bookUuid = seed({ ebook })

    const response = await download(bookUuid, "ebook", { range })

    expect(response.status).toBe(status)
    expect(response.headers.get("Content-Range")).toBe(contentRange)
    expect(await response.text()).toBe(body)
    await vi.waitFor(() => {
      expect(openedFiles.every(({ fd }) => fd === -1)).toBe(true)
    })
  })

  it("closes the file when the download is cancelled", async () => {
    const ebook = join(root, "book.epub")
    await writeFile(ebook, Buffer.alloc(1_000_000))
    const bookUuid = seed({ ebook })
    const controller = new AbortController()

    const response = await download(bookUuid, "ebook", {
      signal: controller.signal,
    })
    await response.body?.getReader().read()
    expect(openedFiles.some(({ fd }) => fd !== -1)).toBe(true)
    controller.abort()

    await vi.waitFor(() => {
      expect(openedFiles.every(({ fd }) => fd === -1)).toBe(true)
    })
  })

  it("marks the audiobook missing when its folder is gone", async () => {
    const bookUuid = seed({ audiobook: join(root, "deleted") })

    const response = await download(bookUuid, "audiobook")

    expect(response.status).toBe(404)
    expect(await isAudiobookMissing(bookUuid)).toBe(true)
  })

  it("marks the ebook missing when its file is gone", async () => {
    const bookUuid = seed({ ebook: join(root, "deleted.epub") })

    const response = await download(bookUuid, "ebook")

    expect(response.status).toBe(404)
    expect((await getBook(bookUuid))?.ebook?.missing).toBe(true)
  })

  it("does not mark the audiobook missing when only the ebook is gone", async () => {
    await copyFile(FIXTURE, join(audioDir, "book.m4b"))
    const bookUuid = seed({
      audiobook: audioDir,
      ebook: join(root, "deleted.epub"),
    })

    const response = await download(bookUuid, "audiobook-rpf")

    expect(response.status).toBe(500)
    expect(await isAudiobookMissing(bookUuid)).toBe(false)
  })

  it("packs no tracks when the ebook of the package is gone", async () => {
    const addFile = vi.spyOn(ZipFile.prototype, "addFile")
    await writeFile(join(audioDir, "book.m4b"), "audio")
    const bookUuid = seed({
      audiobook: audioDir,
      ebook: join(root, "deleted.epub"),
    })

    const response = await download(bookUuid, "audiobook-rpf")

    expect(response.status).toBe(500)
    expect(addFile).not.toHaveBeenCalled()
  })

  it("finishes the zip when a track of the package cannot be read", async () => {
    const end = vi.spyOn(ZipFile.prototype, "end")
    await writeFile(join(audioDir, "part1.m4b"), "audio")
    const bookUuid = seed({ audiobook: audioDir })

    const response = await download(bookUuid, "audiobook-rpf")

    expect(response.status).toBe(500)
    expect(end).toHaveBeenCalled()
  })

  it("answers with an error when a track cannot be packed", async () => {
    await writeFile(join(audioDir, "part1.m4b"), "audio")
    await mkdir(join(audioDir, "part2.m4b"))
    const bookUuid = seed({ audiobook: audioDir })

    const response = await download(bookUuid, "audiobook")

    expect(response.status).toBe(500)
  }, 10_000)
})
