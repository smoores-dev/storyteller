import { randomUUID } from "node:crypto"
import { basename, dirname, extname, sep } from "node:path"

import { NextResponse } from "next/server"

import { isHiddenFile } from "@storyteller/fs"

import { deleteAssets } from "@/assets/fs"
import { filepathFolder } from "@/assets/library/paths"
import { classifyEpubs } from "@/assets/library/scanner/folder"
import { type FailedFile } from "@/assets/library/scanner/scanReport"
import { type Candidate } from "@/assets/library/scanner/types"
import { isAudioFile, isZipArchive } from "@/audio"
import { withHasPermission } from "@/auth/auth"
import {
  type BookWithRelations,
  deleteBook,
  getBook,
  getBooks,
} from "@/database/books"
import {
  type Epub2ImportStrategy,
  type ImportMode,
} from "@/database/settingsTypes"
import { type UUID } from "@/uuid"

import { parseGetBooksOptions } from "./parseBookQuery"

export const dynamic = "force-dynamic"

/**
 * @summary List all books in the library
 * @desc Use the `alignedOnly` param to limit results to books that
 *       have been aligned by Storyteller successfully.
 */
export const GET = withHasPermission("bookList")(async (request) => {
  const parsed = parseGetBooksOptions(request.nextUrl.searchParams)
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }
  const books = await getBooks(null, request.auth.user.id, {
    ...parsed.opts,
    includeManifest: false,
  })

  return NextResponse.json(books)
})

export const DELETE = withHasPermission("bookDelete")(async (request) => {
  const { books: bookUuids, preventReImport } = (await request.json()) as {
    books: UUID[]
    preventReImport?: boolean
  }

  const books = await getBooks(bookUuids, request.auth.user.id)

  if (books.length !== bookUuids.length) {
    return Response.json({ message: "Not found" }, { status: 404 })
  }

  for (const book of books) {
    await deleteBook(book.uuid, { preventReImport })
    await deleteAssets(book)
  }

  return new Response(null, { status: 204 })
})

export type ImportedBook = BookWithRelations & { importFailures: FailedFile[] }

/**
 * @summary Import a book from file paths on the server
 * @desc When `epub2Strategy` is `"auto"` (or omitted), the endpoint probes
 *       each epub to check its version. If any epub is version 2 and the
 *       import mode is not "copy" (which always upgrades automatically), the
 *       response is `{ epub2Detected: true, paths: [...] }` with status 200 -
 *       the caller should re-submit with an explicit `epub2Strategy` value.
 *
 *       When `epub2Strategy` is an explicit value ("replace", "skip",
 *       "backup-and-convert", "convert-alongside"), the import proceeds
 *       using that strategy.
 *
 *       One import makes one book, with at most one ebook, one aligned ebook
 *       and one audiobook. Files that could not be imported are listed in
 *       `importFailures`.
 */
export const POST = withHasPermission("bookCreate")(async (request) => {
  const {
    paths,
    collection,
    importMode,
    epub2Strategy = "auto",
  } = (await request.json()) as {
    paths: string[]
    collection: UUID | undefined
    importMode: ImportMode
    epub2Strategy?: Epub2ImportStrategy | "auto"
  }

  const epubs = paths.filter((path) => extname(path) === ".epub")
  const audio = paths.filter(
    (path) => (isAudioFile(path) || isZipArchive(path)) && !isHiddenFile(path),
  )

  const { regularEpubs, readaloudEpubs, epub2Paths } =
    await classifyEpubs(epubs)

  const duplicates = [regularEpubs, readaloudEpubs].find(
    (paths) => paths.length > 1,
  )
  if (duplicates) {
    return Response.json(
      {
        message: `You can import one book at a time, but you picked more than one ebook: ${duplicates.map((path) => basename(path)).join(", ")}`,
      },
      { status: 405 },
    )
  }

  // when strategy is "auto" and import mode could be affected by the user's
  // choice, ask what to do with any epub2.
  if (
    epub2Strategy === "auto" &&
    importMode !== "copy" &&
    epub2Paths.length > 0
  ) {
    return Response.json({ epub2Detected: true, paths: epub2Paths })
  }

  const newBookUuid = randomUUID()
  const resolvedStrategy = epub2Strategy === "auto" ? undefined : epub2Strategy

  const candidates: Candidate[] = []

  for (const epubPath of [...regularEpubs, ...readaloudEpubs]) {
    candidates.push({
      folder: filepathFolder(epubPath),
      bookUuidHint: newBookUuid,
      format: readaloudEpubs.includes(epubPath) ? "readaloud" : "ebook",
      filepath: epubPath,
      titleHint: basename(epubPath, extname(epubPath)),
      ...(collection && { collections: [collection] }),
      importMode,
      ...(resolvedStrategy && { epub2ImportStrategy: resolvedStrategy }),
    })
  }

  if (audio.length) {
    if (audio.length > 1) {
      const longestPrefx = longestPrefix(audio).split(sep)
      const notDirectlyUnderLongestPrefix = audio.find(
        (path) => path.split(sep).length !== longestPrefx.length + 1,
      )

      if (notDirectlyUnderLongestPrefix) {
        return Response.json(
          {
            message: `Audio files must be in a single directory. ${notDirectlyUnderLongestPrefix} is not directly under ${longestPrefx.join(sep)}`,
          },
          { status: 405 },
        )
      }
    }

    const audioDirectory =
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      audio.length === 1 ? dirname(audio[0]!) : longestPrefix(audio)

    candidates.push({
      folder: audioDirectory,
      bookUuidHint: newBookUuid,
      format: "audiobook",
      filepath: audioDirectory,
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      titleHint: basename(audio[0]!, extname(audio[0]!)),
      ...(collection && { collections: [collection] }),
      importMode,
    })
  }

  const { scan } = await import("@/assets/library/scanner/scan")
  const { report } = await scan({
    source: "api",
    request: { kind: "candidates", candidates },
    options: { force: true },
    signal: new AbortController().signal,
  })

  const reconciled = await getBook(newBookUuid)
  const importFailures = report?.failedFiles() ?? []

  if (!reconciled) {
    const [failure] = importFailures
    return Response.json(
      {
        message: failure
          ? `${basename(failure.path)}: ${failure.reason}`
          : "Unable to create book from provided paths",
      },
      { status: 405 },
    )
  }

  return Response.json({ ...reconciled, importFailures } satisfies ImportedBook)
})

function longestPrefix(paths: string[]) {
  const pathsSegments = paths.map((path) => path.split(sep))
  const firstPath = pathsSegments[0]
  if (!firstPath || paths.length === 1) return firstPath?.join(sep) ?? ""
  let i = 0
  while (
    firstPath[i] !== undefined &&
    pathsSegments.every((w) => w[i] === firstPath[i])
  )
    i++

  return firstPath.slice(0, i).join(sep)
}
