import { createWriteStream } from "node:fs"
import { mkdir, readdir, stat } from "node:fs/promises"
import { dirname, join, relative, resolve, sep } from "node:path"
import { type Readable } from "node:stream"
import { pipeline } from "node:stream/promises"

import { createReadableStreamFromReadable } from "@remix-run/node"
import contentDisposition from "content-disposition"
import { type Entry, open as openZip, type ZipFile as ZipReader } from "yauzl"
import { ZipFile } from "yazl"

// this needs to be first. if we add an epub first, Archive Util on Macos
// will think the whole thing is an epub.
export function createZip(first: { name: string; data: string }) {
  const zipfile = new ZipFile()
  zipfile.addBuffer(Buffer.from(first.data), first.name, { compress: false })
  return zipfile
}

export async function addFile(
  zipfile: ZipFile,
  filepath: string,
  name: string,
) {
  try {
    if (!(await stat(filepath)).isFile()) {
      return false
    }
  } catch {
    return false
  }

  zipfile.addFile(filepath, name, { compress: false })
  return true
}

export async function addDirectory(
  zipfile: ZipFile,
  dir: string,
  prefix: string,
  include?: (filename: string) => boolean,
) {
  let entries
  try {
    entries = await readdir(dir, { recursive: true, withFileTypes: true })
  } catch {
    return 0
  }

  const filepaths = entries
    .filter((entry) => entry.isFile() && (!include || include(entry.name)))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort((a, b) => a.localeCompare(b))

  for (const filepath of filepaths) {
    zipfile.addFile(filepath, `${prefix}/${relative(dir, filepath)}`, {
      compress: false,
    })
  }

  return filepaths.length
}

export async function endZip(zipfile: ZipFile) {
  const stream = zipfile.outputStream as Readable

  const size = await new Promise<number>((resolve, reject) => {
    zipfile.on("error", (error: Error) => {
      reject(error)
      stream.destroy(error)
    })
    zipfile.end({ forceZip64Format: true, comment: "" }, resolve as () => void)
  })

  return { stream, size }
}

export function zipResponse(
  { stream, size }: { stream: Readable; size: number },
  filename: string,
) {
  return new Response(createReadableStreamFromReadable(stream), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Length": `${size}`,
      "Content-Disposition": contentDisposition(filename),
    },
  })
}

export function openZipFile(path: string): Promise<ZipReader> {
  return new Promise((resolvePromise, reject) => {
    openZip(path, { lazyEntries: true, autoClose: false }, (error, zipfile) => {
      if (error) {
        reject(error)
      } else {
        resolvePromise(zipfile)
      }
    })
  })
}

export function readEntries(zipfile: ZipReader): Promise<Entry[]> {
  return new Promise((resolvePromise, reject) => {
    const entries: Entry[] = []
    zipfile.on("entry", (entry: Entry) => {
      entries.push(entry)
      zipfile.readEntry()
    })
    zipfile.on("end", () => {
      resolvePromise(entries)
    })
    zipfile.on("error", reject)
    zipfile.readEntry()
  })
}

function openEntryStream(zipfile: ZipReader, entry: Entry): Promise<Readable> {
  return new Promise((resolvePromise, reject) => {
    zipfile.openReadStream(entry, (error, readable) => {
      if (error) {
        reject(error)
      } else {
        resolvePromise(readable)
      }
    })
  })
}

export async function extractZip(path: string, directory: string) {
  const root = resolve(directory)
  const zipfile = await openZipFile(path)
  try {
    const entries = await readEntries(zipfile)
    for (const entry of entries) {
      if (entry.fileName.endsWith("/")) {
        continue
      }

      const target = resolve(root, entry.fileName)
      if (!target.startsWith(root + sep)) {
        continue
      }

      await mkdir(dirname(target), { recursive: true })
      await pipeline(
        await openEntryStream(zipfile, entry),
        createWriteStream(target),
      )
    }
  } finally {
    zipfile.close()
  }
}
