import { randomUUID } from "node:crypto"
import { readFile, rm, stat, writeFile } from "node:fs/promises"
import { join } from "node:path"

import { NextRequest } from "next/server"
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import {
  type TestDbContext,
  seedBooks,
  setupTestDb,
} from "@/__tests__/harness/testDb"
import {
  DELETE,
  PATCH,
  POST,
} from "@/app/api/v2/books/[bookId]/replace-asset/upload/[[...path]]/route"
import { POST as finalize } from "@/app/api/v2/books/[bookId]/replace-asset/upload/finalize/route"
import { UPLOADS_DIR } from "@/directories"

const { root, previousDataDir } = await vi.hoisted(async () => {
  const fs = await import("node:fs/promises")
  const os = await import("node:os")
  const path = await import("node:path")
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "storyteller-replace-"))
  const previousDataDir = process.env["STORYTELLER_DATA_DIR"]
  process.env["STORYTELLER_DATA_DIR"] = path.join(root, "data")
  return { root, previousDataDir }
})

const replaced = vi.hoisted(() => [] as { uploadPath: string }[])

vi.mock("@/auth/auth", () => ({
  withHasPermission: () => (handler: unknown) => handler,
}))

vi.mock("@/assets/library/scanner/replaceAsset", () => ({
  replaceBookAssetFromUpload: (options: { uploadPath: string }) => {
    replaced.push(options)
    return Promise.resolve()
  },
}))

let ctx!: TestDbContext
let bookUuid!: string

beforeEach(() => {
  ctx = setupTestDb()
  bookUuid = seedBooks(ctx, [{ title: "Moby Dick" }])[0] ?? ""
  replaced.length = 0
})

afterEach(() => {
  ctx[Symbol.dispose]()
})

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
  if (previousDataDir === undefined) {
    delete process.env["STORYTELLER_DATA_DIR"]
  } else {
    process.env["STORYTELLER_DATA_DIR"] = previousDataDir
  }
})

function params() {
  return { params: Promise.resolve({ bookId: bookUuid }) }
}

function encodeMetadata(metadata: Record<string, string>) {
  return Object.entries(metadata)
    .map(([key, value]) => `${key} ${Buffer.from(value).toString("base64")}`)
    .join(",")
}

async function upload(metadata: Record<string, string>, body = "book") {
  const base = `http://localhost/api/v2/books/${bookUuid}/replace-asset/upload`
  const created = await POST(
    new NextRequest(base, {
      method: "POST",
      headers: {
        "Tus-Resumable": "1.0.0",
        "Upload-Length": String(body.length),
        "Upload-Metadata": encodeMetadata({
          bookUuid,
          format: "ebook",
          ...metadata,
        }),
      },
    }),
    params(),
  )
  expect(created?.status).toBe(201)
  const id = created?.headers.get("location")?.split("/").at(-1) ?? ""

  return await PATCH(
    new NextRequest(`${base}/${id}`, {
      method: "PATCH",
      headers: {
        "Tus-Resumable": "1.0.0",
        "Upload-Offset": "0",
        "Content-Type": "application/offset+octet-stream",
      },
      body,
    }),
    params(),
  )
}

async function exists(path: string) {
  return await stat(path).then(
    () => true,
    () => false,
  )
}

describe("tus replace-asset upload", () => {
  it("moves a plain upload into its batch folder", async () => {
    const batchId = randomUUID().toUpperCase()

    const response = await upload({ batchId, filename: "Moby Dick.epub" })

    const filepath = join(UPLOADS_DIR, batchId, "Moby Dick.epub")
    expect(response?.status).toBe(204)
    expect(await readFile(filepath, "utf-8")).toBe("book")
    expect(replaced.map(({ uploadPath }) => uploadPath)).toEqual([filepath])
  })

  it.each([
    ["../../escaped.epub", join(root, "data", "escaped.epub")],
    ["..\\..\\escaped.epub", join(UPLOADS_DIR, "..\\..\\escaped.epub")],
  ])("rejects the filename %j", async (filename, escaped) => {
    const response = await upload({ batchId: randomUUID(), filename })

    expect(response?.status).toBe(400)
    expect(await exists(escaped)).toBe(false)
    expect(replaced).toHaveLength(0)
  })

  it.each(["../escaped", "..", "batch"])(
    "rejects the batchId %j",
    async (batchId) => {
      const response = await upload({ batchId, filename: "book.epub" })

      expect(response?.status).toBe(400)
      expect(await exists(join(root, "data", "escaped"))).toBe(false)
      expect(await exists(join(root, "data", "book.epub"))).toBe(false)
      expect(replaced).toHaveLength(0)
    },
  )

  it("rejects a bookUuid that is not a UUID", async () => {
    const response = await upload({
      bookUuid: "../escaped",
      batchId: randomUUID(),
      filename: "book.epub",
    })

    expect(response?.status).toBe(400)
    expect(replaced).toHaveLength(0)
  })

  it("ignores an upload id that points outside the upload folder", async () => {
    const victim = join(root, "data", "victim.txt")
    await writeFile(victim, "keep")

    const response = await DELETE(
      new NextRequest(
        `http://localhost/api/v2/books/${bookUuid}/replace-asset/upload/..%2Fvictim.txt`,
        { method: "DELETE", headers: { "Tus-Resumable": "1.0.0" } },
      ),
      params(),
    )

    expect(response?.status).toBe(404)
    expect(await readFile(victim, "utf-8")).toBe("keep")
  })
})

describe("POST /api/v2/books/[bookId]/replace-asset/upload/finalize", () => {
  function post(body: unknown) {
    return finalize(
      new NextRequest(
        `http://localhost/api/v2/books/${bookUuid}/replace-asset/upload/finalize`,
        { method: "POST", body: JSON.stringify(body) },
      ),
      params(),
    )
  }

  it("scans the batch folder", async () => {
    const batchId = randomUUID()

    const response = await post({ batchId })

    expect(response?.status).toBe(204)
    expect(replaced.map(({ uploadPath }) => uploadPath)).toEqual([
      join(UPLOADS_DIR, bookUuid, batchId),
    ])
  })

  it.each(["../../escaped", "..", ""])(
    "rejects the batchId %j",
    async (batchId) => {
      const response = await post({ batchId })

      expect(response?.status).toBe(400)
      expect(replaced).toHaveLength(0)
    },
  )
})
