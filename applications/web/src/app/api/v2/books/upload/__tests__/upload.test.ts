import { randomUUID } from "node:crypto"
import { readFile, rm, stat, writeFile } from "node:fs/promises"
import { join } from "node:path"

import { NextRequest } from "next/server"
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest"

import {
  DELETE,
  PATCH,
  POST,
} from "@/app/api/v2/books/upload/[[...path]]/route"
import { POST as finalize } from "@/app/api/v2/books/upload/finalize/route"
import { UPLOADS_DIR } from "@/directories"

const { root, previousDataDir } = await vi.hoisted(async () => {
  const fs = await import("node:fs/promises")
  const os = await import("node:os")
  const path = await import("node:path")
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "storyteller-upload-"))
  const previousDataDir = process.env["STORYTELLER_DATA_DIR"]
  process.env["STORYTELLER_DATA_DIR"] = path.join(root, "data")
  return { root, previousDataDir }
})

const scans = vi.hoisted(() => [] as unknown[])

vi.mock("@/auth/auth", () => ({
  withHasPermission: () => (handler: unknown) => handler,
}))

vi.mock("@/assets/library/scanner/scan", () => ({
  scan: (options: unknown) => {
    scans.push(options)
    return Promise.resolve()
  },
}))

vi.mock("@/assets/debugBundle", () => ({
  isDebugBundle: () => Promise.resolve(false),
  importDebugBundle: () => Promise.resolve(),
}))

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
  if (previousDataDir === undefined) {
    delete process.env["STORYTELLER_DATA_DIR"]
  } else {
    process.env["STORYTELLER_DATA_DIR"] = previousDataDir
  }
})

beforeEach(() => {
  scans.length = 0
})

const context = { params: Promise.resolve({}) }

function encodeMetadata(metadata: Record<string, string>) {
  return Object.entries(metadata)
    .map(([key, value]) => `${key} ${Buffer.from(value).toString("base64")}`)
    .join(",")
}

async function upload(metadata: Record<string, string>, body = "book") {
  const created = await POST(
    new NextRequest("http://localhost/api/v2/books/upload", {
      method: "POST",
      headers: {
        "Tus-Resumable": "1.0.0",
        "Upload-Length": String(body.length),
        "Upload-Metadata": encodeMetadata(metadata),
      },
    }),
    context,
  )
  expect(created?.status).toBe(201)
  const id = created?.headers.get("location")?.split("/").at(-1) ?? ""

  return await PATCH(
    new NextRequest(`http://localhost/api/v2/books/upload/${id}`, {
      method: "PATCH",
      headers: {
        "Tus-Resumable": "1.0.0",
        "Upload-Offset": "0",
        "Content-Type": "application/offset+octet-stream",
      },
      body,
    }),
    context,
  )
}

async function exists(path: string) {
  return await stat(path).then(
    () => true,
    () => false,
  )
}

describe("tus book upload", () => {
  it("moves a plain upload into the book's upload folder", async () => {
    const bookUuid = randomUUID().toUpperCase()

    const response = await upload({
      bookUuid,
      filename: "Moby Dick.epub",
      filetype: "application/epub+zip",
    })

    const filepath = join(UPLOADS_DIR, bookUuid, "Moby Dick.epub")
    expect(response?.status).toBe(204)
    expect(await readFile(filepath, "utf-8")).toBe("book")
    expect(scans).toHaveLength(1)
    expect(JSON.stringify(scans[0])).toContain(JSON.stringify(filepath))
  })

  it.each([
    ["../../escaped.epub", join(root, "data", "escaped.epub")],
    [join(root, "absolute.epub"), join(root, "absolute.epub")],
    ["..\\..\\escaped.epub", join(UPLOADS_DIR, "..\\..\\escaped.epub")],
  ])("rejects the filename %j", async (filename, escaped) => {
    const response = await upload({
      bookUuid: randomUUID(),
      filename,
      filetype: "application/epub+zip",
    })

    expect(response?.status).toBe(405)
    expect(await exists(escaped)).toBe(false)
    expect(scans).toHaveLength(0)
  })

  it.each(["../escaped", "..", "not-a-uuid"])(
    "rejects the bookUuid %j",
    async (bookUuid) => {
      const response = await upload({
        bookUuid,
        filename: "book.epub",
        filetype: "application/epub+zip",
      })

      expect(response?.status).toBe(405)
      expect(await exists(join(root, "data", "escaped"))).toBe(false)
      expect(await exists(join(root, "data", "book.epub"))).toBe(false)
      expect(scans).toHaveLength(0)
    },
  )

  it("ignores an upload id that points outside the upload folder", async () => {
    const victim = join(root, "data", "victim.txt")
    await writeFile(victim, "keep")

    const response = await DELETE(
      new NextRequest("http://localhost/api/v2/books/upload/..%2Fvictim.txt", {
        method: "DELETE",
        headers: { "Tus-Resumable": "1.0.0" },
      }),
      context,
    )

    expect(response?.status).toBe(404)
    expect(await readFile(victim, "utf-8")).toBe("keep")
  })
})

describe("POST /api/v2/books/upload/finalize", () => {
  it("scans the book's upload folder", async () => {
    const bookUuid = randomUUID()

    const response = await finalize(
      new NextRequest("http://localhost/api/v2/books/upload/finalize", {
        method: "POST",
        body: JSON.stringify({ bookUuid }),
      }),
      context,
    )

    expect(response?.status).toBe(204)
    expect(JSON.stringify(scans[0])).toContain(
      JSON.stringify(join(UPLOADS_DIR, bookUuid)),
    )
  })

  it.each(["../escaped", "..", ""])(
    "rejects the bookUuid %j",
    async (bookUuid) => {
      const response = await finalize(
        new NextRequest("http://localhost/api/v2/books/upload/finalize", {
          method: "POST",
          body: JSON.stringify({ bookUuid }),
        }),
        context,
      )

      expect(response?.status).toBe(400)
      expect(scans).toHaveLength(0)
    },
  )
})
