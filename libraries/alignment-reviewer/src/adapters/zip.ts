import {
  BlobWriter,
  type FileEntry,
  Reader,
  ZipReader,
} from "@zip.js/zip.js/lib/zip-core-native.js"

export type ZipSource = string | (() => Promise<string>)

export type ReadZipEntry = (href: string) => Promise<Blob>

function sourceUrl(source: ZipSource): Promise<string> {
  return typeof source === "string" ? Promise.resolve(source) : source()
}

async function fetchRange(source: ZipSource, start: number, end: number) {
  const url = await sourceUrl(source)
  const response = await fetch(url, {
    headers: { Range: `bytes=${start}-${end}` },
  })
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`)
  }
  return response
}

function totalSize(contentRange: string | null): number | null {
  const total = contentRange?.split("/")[1]
  if (!total || total === "*") return null
  const size = Number(total)
  return Number.isSafeInteger(size) ? size : null
}

class RangeReader extends Reader<ZipSource> {
  #source: ZipSource
  #data: Uint8Array | null = null

  constructor(source: ZipSource) {
    super(source)
    this.#source = source
  }

  override async init() {
    await super.init?.()
    const probe = await fetchRange(this.#source, 0, 0)
    const size =
      probe.status === 206
        ? totalSize(probe.headers.get("Content-Range"))
        : null
    if (size === null) {
      const response =
        probe.status === 206
          ? await fetch(await sourceUrl(this.#source))
          : probe
      this.#data = new Uint8Array(await response.arrayBuffer())
      this.size = this.#data.length
      return
    }
    await probe.body?.cancel()
    this.size = size
  }

  override async readUint8Array(index: number, length: number) {
    if (this.#data) return this.#data.subarray(index, index + length)
    const end = Math.min(index + length, this.size) - 1
    if (end < index) return new Uint8Array()
    const response = await fetchRange(this.#source, index, end)
    const data = new Uint8Array(await response.arrayBuffer())
    return response.status === 206 ? data : data.subarray(index, index + length)
  }
}

function entryName(href: string): string {
  const path = href.split(/[?#]/)[0] ?? href
  return decodeURIComponent(path.replace(/^\/+/, ""))
}

export function createZipReader(source: ZipSource): ReadZipEntry {
  let entries: Promise<Map<string, FileEntry>> | null = null

  function load() {
    entries ??= new ZipReader(new RangeReader(source), {
      useWebWorkers: false,
    })
      .getEntries()
      .then(
        (all) =>
          new Map(
            all
              .filter((entry): entry is FileEntry => !entry.directory)
              .map((entry) => [entry.filename, entry]),
          ),
      )
      .catch((error: unknown) => {
        entries = null
        throw error
      })
    return entries
  }

  return async (href) => {
    const name = entryName(href)
    const entry = (await load()).get(name)
    if (!entry) throw new Error(`No ${name} in the archive`)
    return entry.getData(new BlobWriter())
  }
}
