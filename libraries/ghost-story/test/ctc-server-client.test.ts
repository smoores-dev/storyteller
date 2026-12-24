import assert from "node:assert"
import { createHash } from "node:crypto"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { createServer, type IncomingMessage, type Server } from "node:http"
import { type AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, beforeAll, beforeEach, describe, it } from "vitest"

import {
  EmissionServerError,
  uploadFile,
} from "../src/emission/CtcServerClient.ts"

const body = new Uint8Array([1, 2, 3, 4, 5])

function sha256(value: Uint8Array): string {
  return createHash("sha256").update(value).digest("hex")
}

async function readBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of request) {
    chunks.push(Buffer.from(chunk as Uint8Array))
  }
  return Buffer.concat(chunks)
}

type UploadState = {
  size: number
  offset: number
  body: Buffer
}

type State = {
  tus: boolean
  known: boolean
  failPatch: boolean
  hangFirstPatch: boolean
  postHeaders: IncomingMessage["headers"] | undefined
  patchOffsets: number[]
  rawBody: Buffer | null
  deleted: boolean
  upload: UploadState | undefined
}

let state: State
let server: Server
let url: string
let directory: string
let filepath: string

async function handle(
  request: IncomingMessage,
  response: import("node:http").ServerResponse,
) {
  const path = new URL(request.url ?? "/", "http://localhost").pathname

  if (request.method === "OPTIONS" && path === "/v1/uploads") {
    if (!state.tus) {
      response.statusCode = 404
      response.end()
      return
    }
    response.writeHead(204, {
      "Tus-Version": "1.0.0",
      "Tus-Extension": "creation,termination",
      "Tus-Resumable": "1.0.0",
    })
    response.end()
    return
  }

  if (request.method === "POST" && path === "/v1/uploads") {
    state.postHeaders = request.headers
    const id = "a".repeat(32)
    state.upload = {
      size: Number(request.headers["upload-length"]),
      offset: 0,
      body: Buffer.alloc(0),
    }
    response.writeHead(201, {
      Location: `/v1/uploads/${id}`,
      "Tus-Resumable": "1.0.0",
    })
    response.end()
    return
  }

  if (path.startsWith("/v1/uploads/")) {
    const upload = state.upload
    if (!upload) {
      response.statusCode = 404
      response.end()
      return
    }

    if (request.method === "HEAD") {
      response.writeHead(200, {
        "Upload-Offset": String(upload.offset),
        "Upload-Length": String(upload.size),
        "Tus-Resumable": "1.0.0",
      })
      response.end()
      return
    }

    if (request.method === "PATCH") {
      const chunk = await readBody(request)
      state.patchOffsets.push(upload.offset)
      if (state.hangFirstPatch && state.patchOffsets.length === 1) {
        await new Promise((resolve) => {
          setTimeout(resolve, 100)
        })
        return
      }
      if (state.failPatch && upload.offset + chunk.byteLength >= upload.size) {
        response.statusCode = 422
        response.end("hash mismatch")
        return
      }
      upload.body = Buffer.concat([upload.body, chunk])
      upload.offset += chunk.byteLength
      response.writeHead(204, {
        "Upload-Offset": String(upload.offset),
        "Tus-Resumable": "1.0.0",
      })
      response.end()
      return
    }

    if (request.method === "DELETE") {
      state.deleted = true
      response.statusCode = 204
      response.end()
      return
    }
  }

  if (path.startsWith("/v1/files/")) {
    if (request.method === "HEAD") {
      response.statusCode = state.known ? 200 : 404
      response.end()
      return
    }
    if (request.method === "PUT") {
      state.rawBody = await readBody(request)
      response.statusCode = 201
      response.setHeader("Content-Type", "application/json")
      response.end(
        JSON.stringify({
          sha256: path.split("/").at(-1),
          size: state.rawBody.byteLength,
        }),
      )
      return
    }
  }

  response.statusCode = 404
  response.end()
}

beforeAll(async () => {
  server = createServer((request, response) => {
    void handle(request, response).catch((error: unknown) => {
      response.statusCode = 500
      response.end(error instanceof Error ? error.message : String(error))
    })
  })
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve)
  })
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  directory = await mkdtemp(join(tmpdir(), "ghost-story-tus-"))
  filepath = join(directory, "input.bin")
  await writeFile(filepath, body)
})

beforeEach(() => {
  state = {
    tus: true,
    known: false,
    failPatch: false,
    hangFirstPatch: false,
    postHeaders: undefined,
    patchOffsets: [],
    rawBody: null,
    deleted: false,
    upload: undefined,
  }
})

afterAll(async () => {
  await new Promise<void>((resolve) => {
    server.close(() => {
      resolve()
    })
  })
  await rm(directory, { recursive: true, force: true })
})

describe("remote emission uploads", () => {
  it("uses the tus client default when maxChunkSize is null", async () => {
    const result = await uploadFile(filepath, {
      url,
      apiKey: "secret",
      maxChunkSize: null,
    })

    assert.strictEqual(result, sha256(body))
    assert.deepStrictEqual(state.patchOffsets, [0])
    assert.deepStrictEqual(state.upload?.body, Buffer.from(body))
  })

  it("uses tus metadata, authorization, and the configured chunk size", async () => {
    const result = await uploadFile(filepath, {
      url,
      apiKey: "secret",
      maxChunkSize: 2,
    })

    assert.strictEqual(result, sha256(body))
    assert.strictEqual(state.rawBody, null)
    assert.strictEqual(state.postHeaders?.authorization, "Bearer secret")
    assert.ok(state.postHeaders)
    const metadata = String(state.postHeaders["upload-metadata"])
    assert.ok(
      metadata.includes(
        `sha256 ${Buffer.from(sha256(body)).toString("base64")}`,
      ),
    )
    assert.ok(
      metadata.includes(`ext ${Buffer.from(".bin").toString("base64")}`),
    )
    assert.deepStrictEqual(state.patchOffsets, [0, 2, 4])
    assert.deepStrictEqual(state.upload?.body, Buffer.from(body))
  })

  it("falls back to raw PUT when tus is unavailable", async () => {
    state.tus = false
    const result = await uploadFile(filepath, { url, apiKey: "secret" })

    assert.strictEqual(result, sha256(body))
    assert.deepStrictEqual(state.rawBody, Buffer.from(body))
    assert.strictEqual(state.postHeaders, undefined)
  })

  it("skips uploading when the file is already stored", async () => {
    state.known = true
    const result = await uploadFile(filepath, { url, apiKey: "secret" })

    assert.strictEqual(result, sha256(body))
    assert.strictEqual(state.postHeaders, undefined)
    assert.strictEqual(state.rawBody, null)
  })

  it("retries a timeout and resumes within the same invocation", async () => {
    state.hangFirstPatch = true
    const result = await uploadFile(filepath, {
      url,
      apiKey: "secret",
      timeout: 20,
      maxChunkSize: 2,
    })

    assert.strictEqual(result, sha256(body))
    assert.deepStrictEqual(state.patchOffsets, [0, 0, 2, 4])
    assert.deepStrictEqual(state.upload?.body, Buffer.from(body))
  })

  it("aborts without terminating the partial upload", async () => {
    state.hangFirstPatch = true
    const controller = new AbortController()
    const uploading = uploadFile(
      filepath,
      { url, apiKey: "secret", timeout: 1000, maxChunkSize: 2 },
      controller.signal,
    )
    const rejection = assert.rejects(uploading)

    for (let attempt = 0; attempt < 100; attempt++) {
      if (state.patchOffsets.length > 0) break
      await new Promise((resolve) => {
        setTimeout(resolve, 5)
      })
    }
    assert.ok(state.patchOffsets.length > 0)
    controller.abort()
    await rejection
    assert.strictEqual(state.deleted, false)
  })

  it("does not fall back after a tus upload error", async () => {
    state.failPatch = true
    await assert.rejects(
      uploadFile(filepath, { url, apiKey: "secret", maxChunkSize: 2 }),
      (error: unknown) => {
        assert.ok(error instanceof EmissionServerError)
        assert.strictEqual(error.status, 422)
        return true
      },
    )
    assert.strictEqual(state.rawBody, null)
  })
})
