import { createHash } from "node:crypto"
import { extname } from "node:path"

import { type NextRequest, after } from "next/server"

import { assertHasPermission } from "@/auth/auth"
import {
  type BookFormat,
  type BookWithRelations,
  getBook,
  markFormatMissing,
} from "@/database/books"
import { getSettings } from "@/database/settings"
import type { UserWithPermissions } from "@/database/users"
import { logger } from "@/logging"
import { isReadiumServiceError } from "@/reader/BookService"
import { getReadiumService } from "@/services/readiumService"
import { getContentTimestamp } from "@/utils/cacheBustingFetch"
import type { UUID } from "@/uuid"
import { getCurrentVersion } from "@/versions"

type Params = {
  bookId: UUID
  path: string[]
}

const FORWARDED_REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "range",
  "if-range",
]

// Cache-Control max-age is expressed in seconds.
const ONE_SECOND = 1
const ONE_MINUTE = 60 * ONE_SECOND
const ONE_HOUR = 60 * ONE_MINUTE
const ONE_WEEK = 7 * 24 * ONE_HOUR
const ONE_YEAR = 365 * 24 * ONE_HOUR

const CACHE_RULES = {
  immutable: {
    patterns: [/\.css$/, /\.js$/, /\.woff2?$/, /\.ttf$/, /\.otf$/, /\.eot$/],
    directive: `public, max-age=${ONE_YEAR}, immutable`,
  },

  longTerm: {
    patterns: [/manifest\.json$/, /\.json$/, /\.xml$/],
    directive: `public, max-age=${ONE_HOUR}, must-revalidate`,
  },

  shortTerm: {
    patterns: [/\.html?$/, /\.xhtml$/],
    directive: `public, max-age=${ONE_HOUR}, must-revalidate`,
  },

  images: {
    patterns: [/\.(jpg|jpeg|png|gif|svg|webp)$/i],
    directive: `public, max-age=${ONE_WEEK}, must-revalidate`,
  },

  media: {
    patterns: [/\.(mp3|wav|ogg|m4a|aac|webm|mp4)$/i],
    directive: `public, max-age=${ONE_WEEK}, must-revalidate`,
  },

  default: {
    patterns: [],
    directive: `public, max-age=${ONE_HOUR}, must-revalidate`,
  },
} as const

function getCacheRule(path: string) {
  for (const [name, rule] of Object.entries(CACHE_RULES)) {
    if (name === "default") continue
    if (rule.patterns.some((pattern) => pattern.test(path))) {
      return rule
    }
  }
  return CACHE_RULES.default
}

function generateETag(
  bookId: string,
  path: string,
  version: string,
  contentTimestamp?: string,
) {
  const hash = createHash("sha256")
  hash.update(bookId)
  hash.update(path)
  hash.update(version)
  if (contentTimestamp) {
    hash.update(contentTimestamp)
  }
  return `"${hash.digest("hex").slice(0, 16)}"`
}

function checkIfNoneMatch(request: Request, etag: string): boolean {
  const ifNoneMatch = request.headers.get("if-none-match")
  if (!ifNoneMatch) return false

  // handle both single etag and comma-separated list
  const etags = ifNoneMatch.split(",").map((e) => e.trim())
  return etags.includes(etag) || etags.includes("*")
}

function getReadFormat(book: BookWithRelations): BookFormat | null {
  if (book.readaloud?.filepath) return "readaloud"
  if (book.ebook?.filepath) return "ebook"
  return null
}

async function rwp(
  book: BookWithRelations,
  path: string,
  searchParams: URLSearchParams,
  init?: RequestInit & { headers: Headers },
) {
  const bookPath = book.readaloud?.filepath || book.ebook?.filepath
  if (!bookPath) {
    throw new Error("Book path not found")
  }

  const readiumService = getReadiumService()

  // ensure service is running before making request
  if (!readiumService.isRunning()) {
    logger.warn("Readium service not running, attempting to start")
    await readiumService.start()
  }

  if (searchParams.has("v")) {
    searchParams.delete("v")
  }

  const response = await readiumService.makeRequest(
    bookPath,
    path,
    searchParams,
    init,
  )

  return response
}

export const GET = async (
  request: NextRequest,
  context: { params: Promise<Params> },
) => {
  const { bookId, path: pathSegments } = await context.params

  if (
    pathSegments.some(
      (segment) =>
        segment === "" ||
        segment === "." ||
        segment === ".." ||
        segment.includes("/") ||
        segment.includes("\\") ||
        segment.includes("?") ||
        segment.includes("#"),
    )
  ) {
    return Response.json({ message: "Invalid path" }, { status: 400 })
  }

  const extension = extname(pathSegments.at(-1) ?? "").toLowerCase()
  // in safari the iframe cannot easily access the cookies
  const skipAuth = [
    ".jpeg",
    ".jpg",
    ".png",
    ".gif",
    ".svg",
    ".webp",
    ".css",
  ].includes(extension)

  let user: UserWithPermissions | undefined
  if (!skipAuth) {
    user = await assertHasPermission("bookRead")
  }

  const searchParams = request.nextUrl.searchParams
  const path = pathSegments.map(encodeURIComponent).join("/")

  const cacheBust =
    searchParams.get("v") ||
    searchParams.get("version") ||
    searchParams.get("bust") ||
    request.headers.get("x-cache-bust") ||
    request.headers.get("x-content-version")
  const noCacheRequested =
    searchParams.has("no-cache") ||
    request.headers.get("cache-control")?.includes("no-cache") ||
    request.headers.has("x-cache-bust")

  const [book] = await Promise.all([getBook(bookId, user?.id), getSettings()])

  if (!book) {
    return Response.json(
      { message: `Could not find book with id ${bookId}` },
      { status: 404 },
    )
  }

  const contentTimestamp = getContentTimestamp(book)

  // get app version for cache busting
  const appVersion = getCurrentVersion()
  const cacheVersion = cacheBust || `${appVersion}-${contentTimestamp}`

  const etag = generateETag(bookId, path, cacheVersion, contentTimestamp)

  // skip cache check if no-cache is requested
  if (!noCacheRequested && checkIfNoneMatch(request, etag)) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: etag,
        "X-Content-Timestamp": contentTimestamp,
      },
    })
  }

  const cacheRule = getCacheRule(path)

  const newHeaders = new Headers()
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name)
    if (value) newHeaders.set(name, value)
  }
  // we don't want readium to compress the response
  newHeaders.set("Accept-Encoding", "identity")

  const abortController = new AbortController()

  // if client disconnects, abort the readium request
  request.signal.addEventListener("abort", () => {
    logger.debug(`Client disconnected, aborting readium request for ${path}`)
    abortController.abort()
  })

  let response: Response
  try {
    response = await rwp(book, path, searchParams, {
      headers: newHeaders,
      signal: abortController.signal,
    })
  } catch (error) {
    // don't want to use instanceof
    if (isReadiumServiceError(error)) {
      if (error.errorType === "file_not_found") {
        logger.error(
          {
            err: error,
          },
          `Book file not found: ${book.title} (${bookId})`,
        )

        const format = getReadFormat(book)
        if (format) {
          after(() => markFormatMissing(bookId, format))
        }

        return Response.json(
          {
            error: "book_not_found",
            message:
              "The book file could not be found on disk. It may have been moved or deleted.",
            bookId,
          },
          {
            status: 404,
            headers: {
              "Cache-Control": "no-cache, no-store, must-revalidate",
            },
          },
        )
      }

      if (error.errorType === "file_not_found_in_book") {
        logger.error({ err: error }, `Resource not found in book: ${path}`)
        return Response.json(
          {
            error: "resource_not_found",
            message: "The requested resource was not found in the book.",
            path,
          },
          {
            status: 404,
            headers: {
              "Cache-Control": "no-cache, no-store, must-revalidate",
            },
          },
        )
      }

      if (error.errorType === "not_running") {
        logger.error({ err: error }, "Readium service is not running")
        return Response.json(
          {
            error: "service_unavailable",
            message: "The book reading service is not available.",
          },
          {
            status: 503,
            headers: {
              "Cache-Control": "no-cache, no-store, must-revalidate",
            },
          },
        )
      }
    }

    logger.error(
      {
        err: error,
      },
      `Unexpected error reading book resource: ${path}`,
    )
    return Response.json(
      {
        error: "internal_error",
        message: "An unexpected error occurred while reading the book.",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
        },
      },
    )
  }

  const contentType = response.headers.get("content-type") ?? ""
  if (
    skipAuth &&
    !contentType.startsWith("image/") &&
    !contentType.startsWith("text/css")
  ) {
    await response.body?.cancel()
    return Response.json(
      { message: `Could not find ${path}` },
      {
        status: 404,
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
        },
      },
    )
  }

  if (!response.body) {
    return new Response(null, {
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
      status: response.status,
      statusText: response.statusText,
    })
  }

  const responseHeaders = new Headers(response.headers)
  responseHeaders.set("ETag", etag)
  responseHeaders.set("X-Content-Timestamp", contentTimestamp)
  responseHeaders.set(
    "Cache-Control",
    noCacheRequested
      ? "no-cache, no-store, must-revalidate"
      : cacheRule.directive,
  )
  responseHeaders.set("Vary", "Authorization")
  responseHeaders.set("Content-Security-Policy", "sandbox")
  responseHeaders.set("X-Content-Type-Options", "nosniff")

  // we need to do this somewhat awkward song-and-dance because otherwise the stream will stay open, like, forever, until readium times it out
  // weirdly that doesn't cause any issues seemingly other than some errors in the console, but probably best to handle it properly
  const reader = response.body.getReader()
  const stream = new ReadableStream({
    async start(controller) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition, no-constant-condition
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          controller.enqueue(value)
        }
        controller.close()
      } catch (error) {
        // if aborted, cancel the upstream reader
        reader.cancel().catch(() => {})
        if (
          error instanceof Error &&
          (error.name === "AbortError" || error.message.includes("aborted"))
        ) {
          logger.debug(`Stream aborted for ${path}`)
        } else {
          logger.error({ err: error }, `Stream error for ${path}`)
          controller.error(error)
        }
      }
    },
    // V this is the most important part
    cancel() {
      // when client cancels, cancel the upstream reader
      logger.debug(`Client cancelled stream for ${path}`)
      reader.cancel().catch(() => {})
      abortController.abort()
    },
  })

  if (response.status > 300) {
    responseHeaders.set("Cache-Control", "no-cache, no-store, must-revalidate")
  }

  return new Response(stream, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  })
}
