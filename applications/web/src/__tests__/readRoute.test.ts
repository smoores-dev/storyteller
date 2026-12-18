import assert from "node:assert"

import { NextRequest } from "next/server"
import { beforeEach, describe, it, vi } from "vitest"

import { GET } from "@/app/api/v2/books/[bookId]/read/[...path]/route"
import type { UUID } from "@/uuid"

const calls = vi.hoisted(() => ({
  auth: 0,
  assetPaths: [] as string[],
  contentType: "text/css",
}))

vi.mock("@/auth/auth", () => ({
  assertHasPermission: () => {
    calls.auth++
    return Promise.reject(new Error("NEXT_REDIRECT"))
  },
}))

vi.mock("@/database/books", () => ({
  getBook: () =>
    Promise.resolve({
      uuid: "00000000-0000-0000-0000-000000000000",
      ebook: { filepath: "/books/book.epub" },
      readaloud: null,
    }),
  markFormatMissing: () => Promise.resolve(),
}))

vi.mock("@/database/settings", () => ({
  getSettings: () => Promise.resolve({}),
}))

vi.mock("@/utils/cacheBustingFetch", () => ({
  getContentTimestamp: () => "0",
}))

vi.mock("@/services/readiumService", () => ({
  getReadiumService: () => ({
    isRunning: () => true,
    makeRequest: (_filepath: string, assetPath: string) => {
      calls.assetPaths.push(assetPath)
      return Promise.resolve(
        new Response("body", {
          status: 200,
          headers: { "content-type": calls.contentType },
        }),
      )
    },
  }),
}))

const bookId = "00000000-0000-0000-0000-000000000000" as UUID

function get(rawPath: string, path: string[]) {
  return GET(
    new NextRequest(`http://localhost/api/v2/books/${bookId}/read/${rawPath}`),
    { params: Promise.resolve({ bookId, path }) },
  )
}

describe("book read route", () => {
  beforeEach(() => {
    calls.auth = 0
    calls.assetPaths = []
    calls.contentType = "text/css"
  })

  it("rejects an encoded query or fragment that fakes an extension", async () => {
    for (const path of [
      ["manifest.json?.css"],
      ["OEBPS", "chapter1.xhtml#.png"],
      ["OEBPS", "chapter1.xhtml?x=.jpg"],
    ]) {
      const response = await get(path.map(encodeURIComponent).join("/"), path)
      assert.strictEqual(response.status, 400)
    }
    assert.strictEqual(calls.auth, 0)
    assert.deepStrictEqual(calls.assetPaths, [])
  })

  it("only serves stylesheets and images without auth", async () => {
    calls.contentType = "application/xhtml+xml"
    const response = await get("OEBPS/style.css", ["OEBPS", "style.css"])
    assert.strictEqual(response.status, 404)
  })

  it("requires auth for chapters", async () => {
    await assert.rejects(
      get("OEBPS/chapter1.xhtml", ["OEBPS", "chapter1.xhtml"]),
      /NEXT_REDIRECT/,
    )
    assert.strictEqual(calls.auth, 1)
    assert.deepStrictEqual(calls.assetPaths, [])
  })

  it("passes stylesheets through as a literal path inside the book", async () => {
    const response = await get("OEBPS/style.css", ["OEBPS", "style.css"])
    assert.strictEqual(response.status, 200)
    assert.strictEqual(calls.auth, 0)
    assert.deepStrictEqual(calls.assetPaths, ["OEBPS/style.css"])
  })

  it("sandboxes what it serves so book scripts can't run in the app", async () => {
    const response = await get("OEBPS/style.css", ["OEBPS", "style.css"])
    assert.strictEqual(
      response.headers.get("Content-Security-Policy"),
      "sandbox",
    )
    assert.strictEqual(
      response.headers.get("X-Content-Type-Options"),
      "nosniff",
    )
  })

  it("rejects segments that would leave the book", async () => {
    for (const path of [
      ["..", "..", "x.css"],
      ["..%2F..%2Fx.css"].map(decodeURIComponent),
      ["a\\..\\x.css"],
      [".", "x.css"],
    ]) {
      const response = await get(path.join("/"), path)
      assert.strictEqual(response.status, 400)
    }
    assert.strictEqual(calls.auth, 0)
    assert.deepStrictEqual(calls.assetPaths, [])
  })
})
