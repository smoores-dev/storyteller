import {
  TextReader,
  Uint8ArrayWriter,
  ZipWriter,
} from "@zip.js/zip.js/lib/zip-core-native.js"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"

import { createGnpHost } from "./gnp.ts"
import { createZipReader } from "./zip.ts"

const files: Record<string, string> = {
  "META-INF/container.xml": "<container/>",
  "OEBPS/Text/chapter 1.xhtml": "<html>Chapter one</html>",
  "manifest.json": '{"readingOrder":[]}',
}

let archive = new Uint8Array()

beforeAll(async () => {
  const writer = new ZipWriter(new Uint8ArrayWriter(), { useWebWorkers: false })
  for (const [name, text] of Object.entries(files)) {
    await writer.add(name, new TextReader(text.repeat(200)))
  }
  archive = await writer.close()
})

type Served = { url: string; range: string | null }

function serve({ ranges }: { ranges: boolean }) {
  const served: Served[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      const range = new Headers(init?.headers).get("Range")
      served.push({ url, range })
      const match = range && /^bytes=(\d+)-(\d+)$/.exec(range)
      if (!ranges || !match) {
        return Promise.resolve(new Response(archive.slice(), { status: 200 }))
      }
      const start = Number(match[1])
      const end = Math.min(Number(match[2]), archive.length - 1)
      return Promise.resolve(
        new Response(archive.slice(start, end + 1), {
          status: 206,
          headers: {
            "Content-Range": `bytes ${start}-${end}/${archive.length}`,
          },
        }),
      )
    }),
  )
  return served
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("createZipReader", () => {
  it("reads entries with range requests", async () => {
    const served = serve({ ranges: true })
    const read = createZipReader("https://zips.test/book.epub")
    const blob = await read("OEBPS/Text/chapter%201.xhtml#p1")
    expect(await blob.text()).toBe(
      files["OEBPS/Text/chapter 1.xhtml"]?.repeat(200),
    )
    expect(served.every((request) => request.range !== null)).toBe(true)
  })

  it("reads the directory once", async () => {
    const served = serve({ ranges: true })
    const read = createZipReader("https://zips.test/book.epub")
    await read("META-INF/container.xml")
    const before = served.length
    await read("manifest.json")
    expect(served.length - before).toBeLessThan(before)
    expect(served.slice(before).map((request) => request.range)).not.toContain(
      "bytes=0-0",
    )
  })

  it("downloads the whole archive when ranges are not honored", async () => {
    const served = serve({ ranges: false })
    const read = createZipReader("https://zips.test/book.epub")
    expect(await (await read("manifest.json")).text()).toBe(
      files["manifest.json"]?.repeat(200),
    )
    await read("META-INF/container.xml")
    expect(served).toHaveLength(1)
  })

  it("asks for a fresh url on every request", async () => {
    const served = serve({ ranges: true })
    let signed = 0
    const read = createZipReader(() =>
      Promise.resolve(`https://zips.test/book.epub?signature=${++signed}`),
    )
    await read("manifest.json")
    expect(new Set(served.map((request) => request.url)).size).toBe(
      served.length,
    )
  })

  it("rejects a missing entry", async () => {
    serve({ ranges: true })
    const read = createZipReader("https://zips.test/book.epub")
    await expect(read("OEBPS/missing.xhtml")).rejects.toThrow(
      "No OEBPS/missing.xhtml in the archive",
    )
  })
})

describe("createGnpHost", () => {
  it("reads each publication from its own archive", async () => {
    const served = serve({ ranges: true })
    const host = createGnpHost({
      ebook: "https://zips.test/book.epub",
      gnp: "https://zips.test/book.gnp",
      audio: () => "https://audio.test/book.m4b",
    })
    await host.fetchPublicationResource("readaloud", "manifest.json")
    expect(served.every((request) => request.url.endsWith(".gnp"))).toBe(true)
  })

  it("resolves every track to the host's audio url", async () => {
    const host = createGnpHost({
      ebook: "https://zips.test/book.epub",
      gnp: "https://zips.test/book.gnp",
      audio: (track) => Promise.resolve(`https://audio.test/${track}`),
    })
    const report = {
      id: "v2",
      createdAt: "2026-12-01T00:00:00Z",
      latest: true,
      report: {} as never,
    }
    expect(
      await host.resolveAudio({ track: "book.m4b", start: 30 }, report),
    ).toEqual({ url: "https://audio.test/book.m4b", offset: 0 })
  })
})
