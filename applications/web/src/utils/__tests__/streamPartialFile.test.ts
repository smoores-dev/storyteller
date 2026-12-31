import { type FileHandle, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { streamPartialFile } from "@/utils/streamPartialFile"

const { openedFiles } = vi.hoisted(() => ({ openedFiles: [] as FileHandle[] }))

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

let root!: string
let track!: string

beforeEach(async () => {
  openedFiles.length = 0
  root = await mkdtemp(join(tmpdir(), "storyteller-stream-partial-file-"))
  track = join(root, "track.mp3")
  await writeFile(track, "0123456789")
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

function request(init: RequestInit = {}) {
  return new Request("http://localhost/track.mp3", init)
}

async function expectClosed() {
  await vi.waitFor(() => {
    expect(openedFiles.map(({ fd }) => fd)).toEqual([-1])
  })
}

describe("streamPartialFile", () => {
  it.each([
    [undefined, 200, null, "0123456789"],
    ["bytes=2-5", 206, "bytes 2-5/10", "2345"],
    ["bytes=7-", 206, "bytes 7-9/10", "789"],
    ["bytes=5-2", 200, null, "0123456789"],
    ["bytes=10-", 416, "bytes */10", ""],
  ])("answers range %s with %i", async (range, status, contentRange, body) => {
    const response = await streamPartialFile(
      request({ headers: range ? { Range: range } : {} }),
      track,
    )

    expect(response.status).toBe(status)
    expect(response.headers.get("Content-Range")).toBe(contentRange)
    expect(await response.text()).toBe(body)
    await expectClosed()
  })

  it("closes an empty file", async () => {
    await writeFile(track, "")

    const response = await streamPartialFile(request(), track)

    expect(response.status).toBe(416)
    await expectClosed()
  })

  it("answers a HEAD request without the file", async () => {
    const response = await streamPartialFile(request({ method: "HEAD" }), track)

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Length")).toBe("10")
    expect(response.body).toBe(null)
    await expectClosed()
  })

  it("closes the file when the client left before it was opened", async () => {
    await writeFile(track, Buffer.alloc(1_000_000))

    await streamPartialFile(request({ signal: AbortSignal.abort() }), track)

    await expectClosed()
  })

  it("closes the file when the client leaves before the answer is sent", async () => {
    await writeFile(track, Buffer.alloc(1_000_000))
    const controller = new AbortController()
    await streamPartialFile(request({ signal: controller.signal }), track)

    controller.abort()

    await expectClosed()
  })
})
