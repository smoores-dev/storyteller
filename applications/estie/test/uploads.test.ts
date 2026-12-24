import assert from "node:assert"
import { createHash } from "node:crypto"
import { readdir, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"

import { afterAll, beforeAll, describe, it } from "vitest"

import {
  type DiskFileStore,
  createServer,
  diskFileStore,
} from "../src/server/index.ts"

const API_KEY = "secret"
const AUTH = { Authorization: `Bearer ${API_KEY}` }
const TUS = { "Tus-Resumable": "1.0.0" }

function encodeMetadata(metadata: Record<string, string>): string {
  return Object.entries(metadata)
    .map(([key, value]) => `${key} ${Buffer.from(value).toString("base64")}`)
    .join(",")
}

function hash(body: Uint8Array): string {
  return createHash("sha256").update(body).digest("hex")
}

describe("tus uploads", () => {
  let files: DiskFileStore
  let app: ReturnType<typeof createServer>

  beforeAll(async () => {
    files = await diskFileStore()
    app = createServer({ services: [], files, apiKey: API_KEY })
  })

  afterAll(async () => {
    await files[Symbol.asyncDispose]()
  })

  async function create(
    body: Uint8Array,
    expectedSha256 = hash(body),
    ext?: string,
  ): Promise<string> {
    const metadata: Record<string, string> = { sha256: expectedSha256 }
    if (ext) metadata["ext"] = ext
    const response = await app.request("/v1/uploads", {
      method: "POST",
      headers: {
        ...AUTH,
        ...TUS,
        "Upload-Length": String(body.byteLength),
        "Upload-Metadata": encodeMetadata(metadata),
      },
    })
    assert.strictEqual(response.status, 201, await response.text())
    const location = response.headers.get("location")
    assert.ok(location)
    return new URL(location).pathname
  }

  async function patch(
    path: string,
    body: Uint8Array,
    offset: number,
  ): Promise<Response> {
    return app.request(path, {
      method: "PATCH",
      headers: {
        ...AUTH,
        ...TUS,
        "Content-Type": "application/offset+octet-stream",
        "Upload-Offset": String(offset),
      },
      body,
    })
  }

  it("resumes a chunked upload and stores the verified file", async () => {
    const body = new Uint8Array([1, 2, 3, 4, 5])
    const sha256 = hash(body)
    const path = await create(body, sha256, ".bin")

    assert.match(path, /^\/v1\/uploads\/[a-f0-9]{32}$/)
    const first = await patch(path, body.slice(0, 2), 0)
    assert.strictEqual(first.status, 204)
    assert.strictEqual(first.headers.get("upload-offset"), "2")

    const partial = await app.request(path, {
      method: "HEAD",
      headers: { ...AUTH, ...TUS },
    })
    assert.strictEqual(partial.status, 200)
    assert.strictEqual(partial.headers.get("upload-offset"), "2")
    assert.strictEqual(partial.headers.get("upload-length"), "5")

    const missing = await app.request(`/v1/files/${sha256}`, {
      method: "HEAD",
      headers: AUTH,
    })
    assert.strictEqual(missing.status, 404)

    const second = await patch(path, body.slice(2), 2)
    assert.strictEqual(second.status, 204)
    assert.strictEqual(second.headers.get("upload-offset"), "5")

    const stored = await app.request(`/v1/files/${sha256}`, { headers: AUTH })
    assert.strictEqual(stored.status, 200)
    assert.deepStrictEqual(new Uint8Array(await stored.arrayBuffer()), body)
    const lease = await files.open(sha256)
    assert.ok(lease)
    assert.ok(lease.path.endsWith(".bin"))
    await lease[Symbol.asyncDispose]()
    assert.deepStrictEqual(await readdir(files.tusStore.directory), [])
  })

  it("stores an empty upload", async () => {
    const body = new Uint8Array()
    await create(body)

    const stored = await app.request(`/v1/files/${hash(body)}`, {
      headers: AUTH,
    })
    assert.strictEqual(stored.status, 200)
    assert.strictEqual((await stored.arrayBuffer()).byteLength, 0)
    assert.deepStrictEqual(await readdir(files.tusStore.directory), [])
  })

  it("supports creation with upload", async () => {
    const body = new Uint8Array([6, 7, 8])
    const response = await app.request("/v1/uploads", {
      method: "POST",
      headers: {
        ...AUTH,
        ...TUS,
        "Content-Type": "application/offset+octet-stream",
        "Upload-Length": String(body.byteLength),
        "Upload-Metadata": encodeMetadata({ sha256: hash(body) }),
      },
      body,
    })
    assert.strictEqual(response.status, 201, await response.text())

    const stored = await app.request(`/v1/files/${hash(body)}`, {
      headers: AUTH,
    })
    assert.strictEqual(stored.status, 200)
    assert.deepStrictEqual(new Uint8Array(await stored.arrayBuffer()), body)
    assert.deepStrictEqual(await readdir(files.tusStore.directory), [])
  })

  it("advertises tus capabilities", async () => {
    const response = await app.request("/v1/uploads", {
      method: "OPTIONS",
      headers: { ...AUTH, Origin: "https://example.com" },
    })
    assert.strictEqual(response.status, 204)
    assert.strictEqual(response.headers.get("tus-version"), "1.0.0")
    assert.match(response.headers.get("tus-extension") ?? "", /creation/)
    assert.match(response.headers.get("tus-extension") ?? "", /termination/)
    assert.match(response.headers.get("tus-extension") ?? "", /expiration/)
  })

  it("reuses an existing file for duplicate content", async () => {
    const body = new Uint8Array([9, 8, 7])
    const firstPath = await create(body)
    assert.strictEqual((await patch(firstPath, body, 0)).status, 204)

    const secondPath = await create(body)
    assert.notStrictEqual(secondPath, firstPath)
    assert.strictEqual((await patch(secondPath, body, 0)).status, 204)

    const stored = await files.open(hash(body))
    assert.ok(stored)
    await stored[Symbol.asyncDispose]()
    assert.deepStrictEqual(await readdir(files.tusStore.directory), [])
  })

  it("requires authentication for tus requests", async () => {
    const response = await app.request("/v1/uploads", {
      method: "POST",
      headers: TUS,
    })
    assert.strictEqual(response.status, 401)

    const item = await app.request(`/v1/uploads/${"a".repeat(32)}`, {
      method: "HEAD",
      headers: TUS,
    })
    assert.strictEqual(item.status, 401)
  })

  it("rejects missing or malformed metadata", async () => {
    const body = new Uint8Array([1, 2, 3])
    const missing = await app.request("/v1/uploads", {
      method: "POST",
      headers: {
        ...AUTH,
        ...TUS,
        "Upload-Length": String(body.byteLength),
      },
    })
    assert.strictEqual(missing.status, 400)

    const invalid = await app.request("/v1/uploads", {
      method: "POST",
      headers: {
        ...AUTH,
        ...TUS,
        "Upload-Length": String(body.byteLength),
        "Upload-Metadata": encodeMetadata({ sha256: "not-a-hash" }),
      },
    })
    assert.strictEqual(invalid.status, 400)
    assert.deepStrictEqual(await readdir(files.tusStore.directory), [])
  })

  it("rejects a hash mismatch without publishing the file", async () => {
    const body = new Uint8Array([1, 2, 3, 4])
    const expected = "0".repeat(64)
    const path = await create(body, expected)
    const response = await patch(path, body, 0)
    assert.strictEqual(response.status, 422)

    const stored = await app.request(`/v1/files/${expected}`, {
      method: "HEAD",
      headers: AUTH,
    })
    assert.strictEqual(stored.status, 404)
    assert.deepStrictEqual(await readdir(files.tusStore.directory), [])
  })

  it("deletes incomplete uploads and rejects unsafe IDs", async () => {
    const body = new Uint8Array([1, 2, 3, 4])
    const path = await create(body)
    assert.strictEqual((await patch(path, body.slice(0, 2), 0)).status, 204)

    const removed = await app.request(path, {
      method: "DELETE",
      headers: { ...AUTH, ...TUS },
    })
    assert.strictEqual(removed.status, 204)
    const missing = await app.request(path, {
      method: "HEAD",
      headers: { ...AUTH, ...TUS },
    })
    assert.strictEqual(missing.status, 404)

    const victim = join(files.tusStore.directory, "victim")
    await writeFile(victim, "keep")
    const unsafe = await app.request("/v1/uploads/..%2Fvictim", {
      method: "HEAD",
      headers: { ...AUTH, ...TUS },
    })
    assert.strictEqual(unsafe.status, 404)
    assert.deepStrictEqual(await readdir(files.tusStore.directory), ["victim"])
    await rm(victim, { force: true })
  })
})

describe("tus upload expiration", () => {
  it("removes abandoned partial uploads", async () => {
    await using files = await diskFileStore({ idleTimeout: 20 })
    const app = createServer({ services: [], files, apiKey: API_KEY })
    const body = new Uint8Array([1, 2, 3, 4])
    const created = await app.request("/v1/uploads", {
      method: "POST",
      headers: {
        ...AUTH,
        ...TUS,
        "Upload-Length": String(body.byteLength),
        "Upload-Metadata": encodeMetadata({ sha256: hash(body) }),
      },
    })
    assert.strictEqual(created.status, 201)

    for (let attempt = 0; attempt < 20; attempt++) {
      if ((await readdir(files.tusStore.directory)).length === 0) break
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    assert.deepStrictEqual(await readdir(files.tusStore.directory), [])
  })
})
