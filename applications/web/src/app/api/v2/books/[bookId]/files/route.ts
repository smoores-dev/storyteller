import { createHash } from "node:crypto"
import { createWriteStream } from "node:fs"
import { type FileHandle, mkdir, open, stat } from "node:fs/promises"
import { relative, dirname, extname } from "node:path"
import { type Readable } from "node:stream"
import { pipeline } from "node:stream/promises"

import { createReadableStreamFromReadable } from "@remix-run/node"
import contentDisposition from "content-disposition"
import { after } from "next/server"
import { ZipFile } from "yazl"

import { Audiobook } from "@storyteller/audiobooks"
import { Epub, MemoryAdapter } from "@storyteller/epub"
import { scratchPath } from "@storyteller/fs"
import { MediaType } from "@storyteller/media-types"

import { getAudiobookTracks } from "@/assets/audiobooks.ts"
import { getExtractedCover } from "@/assets/covers"
import { computeFileHash } from "@/assets/fs"
import { withHasPermission } from "@/auth/auth"
import {
  type BookWithRelations,
  getBook,
  getBookUuid,
  markFormatMissing,
} from "@/database/books"
import { logger } from "@/logging"

type Params = Promise<{
  bookId: string
}>

type Format = "readaloud" | "audiobook" | "audiobook-rpf" | "ebook"

function explicitlyAccepts(
  header: string | null,
  mediaType: MediaType,
): boolean {
  if (!header) return false
  return header.split(",").some((part) => {
    const [essence = "", ...parameters] = part.split(";")
    const q = parameters
      .map((parameter) => parameter.trim().split("="))
      .find(([key]) => key?.trim().toLowerCase() === "q")?.[1]
    if (q !== undefined && !(Number.parseFloat(q) > 0)) return false
    return MediaType.fromMime(essence) === mediaType
  })
}

function determineFormat(book: BookWithRelations, format: Format | null) {
  if (format === "audiobook-rpf") {
    return "audiobook"
  }

  return (
    format ??
    (book.readaloud && "readaloud") ??
    (book.audiobook && "audiobook") ??
    (book.ebook && "ebook")
  )
}

async function getFilepath(
  book: BookWithRelations,
  format: Exclude<Format, "audiobook-rpf">,
  rpf: boolean,
) {
  const filepath = book[format]?.filepath

  if (!filepath) return null

  if (format !== "audiobook") {
    return filepath
  }

  const audioFiles = await getAudiobookTracks(filepath)

  if (audioFiles.length === 1 && !rpf) {
    return audioFiles[0]
  }

  const zipFilepath = scratchPath("storyteller-downloads", `${book.uuid}.zip`)
  await mkdir(dirname(zipFilepath), { recursive: true })

  const epubPath = rpf
    ? (book.readaloud?.filepath ?? book.ebook?.filepath)
    : null
  using epub = epubPath ? await Epub.using(MemoryAdapter).from(epubPath) : null

  const zipfile = new ZipFile()
  const zipStream = zipfile.outputStream as Readable
  zipfile.on("error", (error: Error) => {
    zipStream.destroy(error)
  })

  const written = pipeline(zipStream, createWriteStream(zipFilepath))
  const settled = written.catch(() => undefined)
  await using stack = new AsyncDisposableStack()
  stack.defer(async () => {
    zipfile.end()
    await settled
  })

  for (const audioFile of audioFiles) {
    zipfile.addFile(audioFile, relative(filepath, audioFile), {
      compress: false,
    })
  }

  if (rpf) {
    using audiobook = await Audiobook.from(...audioFiles)

    const audiocover = await getExtractedCover(book, "audiobook")
    if (audiocover) {
      zipfile.addBuffer(audiocover.data, audiocover.filename)
    }

    const manifest = {
      "@context": "http:/readium.org/webpub-manifest/context.jsonld",
      metadata: {
        "@type": "http://schema.org/Audiobook",
        conformsTo: "https://readium.org/webpub-manifest/profiles/audiobook",
        identifier: (await epub?.getUniqueIdentifier()) ?? book.audiobook?.uuid,
        title: book.title,
        description: book.description,
        subject: book.tags.map((tag) => tag.name),
        ...(book.authors.length && {
          author:
            book.authors.length === 1
              ? book.authors[0]?.name
              : book.authors.map((author) => author.name),
        }),
        ...(book.narrators.length && {
          narrator:
            book.narrators.length === 1
              ? book.narrators[0]?.name
              : book.narrators.map((narrator) => narrator.name),
        }),
        language: book.language ?? "und",
        published: (await audiobook.getReleaseDate()) ?? undefined,
        duration: await audiobook.getDuration(),
      },
      links: [
        {
          rel: "self",
          href: "manifest.json",
          type: MediaType.AUDIOBOOK_MANIFEST.mime,
        },
      ],
      readingOrder: (await audiobook.getResources()).map(
        ({ filename, ...resource }) => ({
          ...resource,
          href: filename.replace(filepath, "").replace(/^\//, ""),
        }),
      ),
      resources: audiocover
        ? [
            {
              rel: "cover",
              href: audiocover.filename,
              type: audiocover.mimeType,
            },
          ]
        : [],
      toc: (await audiobook.getChapters()).map((chapter) => ({
        href: `${chapter.filename.replace(filepath, "").replace(/^\//, "")}#t=${chapter.start}`,
        title: chapter.title,
      })),
    }

    zipfile.addBuffer(
      Buffer.from(JSON.stringify(manifest)),
      "manifest.audiobook-manifest",
    )
    zipfile.addBuffer(Buffer.from(JSON.stringify(manifest)), "manifest.json")
  }

  zipfile.end()
  await written

  return zipFilepath
}

async function isMissingFromDisk(filepath: string) {
  try {
    await stat(filepath)
    return false
  } catch (error) {
    return error instanceof Error && "code" in error && error.code === "ENOENT"
  }
}

async function handleOpenError(
  error: unknown,
  book: BookWithRelations,
  format: Exclude<Format, "audiobook-rpf">,
) {
  const message = `Could not open ${format} for book with id ${book.uuid}`
  logger.error({ msg: message, err: error })

  // The error may be about another file, such as the ebook that an audiobook
  // package takes its identifier from, so check the format's own path
  const filepath = book[format]?.filepath
  if (filepath && (await isMissingFromDisk(filepath))) {
    after(() => markFormatMissing(book.uuid, format))
    return Response.json({ message }, { status: 404 })
  }

  return Response.json({ message }, { status: 500 })
}

/**
 * @summary Get files for a book
 * @desc The format query param should be specified as one of 'readaloud',
 *       'audiobook', or 'ebook'. This endpoint supports resumable downloads via
 *       HTTP Accept-Ranges headers.
 */
export const GET = withHasPermission<Params>("bookRead", {
  allowBasicAuth: true,
})(async (request, context) => {
  const { bookId } = await context.params
  const bookUuid = await getBookUuid(bookId)
  const book = await getBook(bookUuid, request.auth.user.id)
  if (!book) {
    return Response.json(
      { message: `Could not find book with id ${bookId}` },
      { status: 404 },
    )
  }

  const range = request.headers.get("Range")?.valueOf()
  const ifRange = request.headers.get("If-Range")?.valueOf()
  const rangesString = range?.replace("bytes=", "")
  const rangeStrings = rangesString?.split(",")

  const optionalFormat = request.nextUrl.searchParams.get(
    "format",
  ) as Format | null

  const format = determineFormat(book, optionalFormat)
  if (!format) {
    return Response.json(
      { message: `Book with id ${bookId} has no valid formats` },
      { status: 404 },
    )
  }
  const rpf =
    explicitlyAccepts(
      request.headers.get("Accept"),
      MediaType.AUDIOBOOK_PACKAGE,
    ) || optionalFormat === "audiobook-rpf"

  const packageExtension = MediaType.AUDIOBOOK_PACKAGE.extension ?? ""

  const normalizedTitle = book.title
    .normalize("NFD")
    .replaceAll(/\p{Diacritic}/gu, "")
    .replaceAll(/[^a-zA-Z0-9-_.~!#$&'()*+,/:;=?@[\] ]/gu, "")

  let filepath: string | null
  try {
    filepath = await getFilepath(book, format, rpf)
  } catch (error) {
    return await handleOpenError(error, book, format)
  }

  if (!filepath) {
    return Response.json(
      { message: `Could not open ${format} for book with id ${bookId}` },
      { status: 404 },
    )
  }

  await using stack = new AsyncDisposableStack()
  let file: FileHandle
  try {
    file = stack.use(await open(filepath))
  } catch (error) {
    return await handleOpenError(error, book, format)
  }

  const stats = await file.stat()
  const lastModified = new Date(stats.mtime).toISOString()
  const etagBase = `${stats.mtime.valueOf()}-${stats.size}`
  const etag = `"${createHash("md5").update(etagBase).digest("hex")}"`

  let start = 0
  let end = stats.size - 1

  const partialResponse =
    range?.startsWith("bytes=") &&
    // We're only supporting single ranges for now
    rangeStrings?.length === 1 &&
    (!ifRange || ifRange === etag || ifRange === lastModified)

  if (partialResponse) {
    // We already ensured that rangeStrings has a length of 1
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    const firstRangeString = rangeStrings[0]!

    const [startString, endString] = firstRangeString.trim().split("-") as [
      string,
      string,
    ]

    try {
      const parsedStart = parseInt(startString.trim(), 10)
      if (!Number.isNaN(parsedStart)) {
        start = parsedStart
      }
      const parsedEnd = parseInt(endString.trim(), 10)
      if (!Number.isNaN(parsedEnd)) {
        end = Math.min(parsedEnd, stats.size - 1)
      }
    } catch {
      // If the ranges weren't valid, then leave the defaults
    }
  }

  if (start > end) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${stats.size}` },
    })
  }

  const hash = await computeFileHash(filepath)

  const status = partialResponse ? 206 : 200
  const headers = {
    "Content-Disposition": contentDisposition(
      `${book.title}${rpf ? packageExtension : extname(filepath)}`,
      {
        fallback: `${normalizedTitle}${rpf ? packageExtension : extname(filepath)}`,
      },
    ),
    "Content-Type": rpf
      ? MediaType.AUDIOBOOK_PACKAGE.mime
      : (MediaType.fromPath(filepath) ?? MediaType.OCTET_STREAM).mime,
    "Content-Length": `${end - start + 1}`,
    "Accept-Ranges": "bytes",
    "Last-Modified": new Date(stats.mtime).toISOString(),
    Etag: etag,
    "X-Storyteller-Hash": hash,
    ...(partialResponse && {
      "Content-Range": `bytes ${start}-${end}/${stats.size}`,
    }),
  }

  if (request.method === "HEAD" || request.signal.aborted) {
    return new Response(null, { status, headers })
  }

  // dont make this `using`, we want to dispose of it manually
  const owned = stack.move()
  const readStream = file.createReadStream({ start, end })
  readStream.on("error", (error) => {
    const clientAbort =
      error.name === "ResponseAborted" ||
      error.message === "aborted" ||
      ("code" in error && error.code === "ERR_STREAM_PREMATURE_CLOSE")

    if (clientAbort) {
      logger.debug({ msg: "download aborted by client", err: error })
      return
    }
    logger.error({ msg: "download stream error", err: error })
  })
  const onAbort = () => readStream.destroy()
  request.signal.addEventListener("abort", onAbort, { once: true })
  readStream.once("close", () => {
    request.signal.removeEventListener("abort", onAbort)
    void owned.disposeAsync()
  })

  return new Response(createReadableStreamFromReadable(readStream), {
    status,
    headers,
  })
})
