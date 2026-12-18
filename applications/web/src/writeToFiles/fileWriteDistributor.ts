import { join } from "node:path"
import { cwd } from "node:process"

import Piscina from "piscina"

import { renameBookAssets } from "@/assets/fs"
import { holdSuppression } from "@/assets/library/scanner/write-intent"
import { renameTranscodeOutputs } from "@/assets/library/transcodeSuffix"
import { getInternalBookDirectory } from "@/assets/paths"
import { type BookWithRelations, getBook, updateBook } from "@/database/books"
import { type Job } from "@/database/jobs"
import { env } from "@/env"
import { rescanAudiobook } from "@/work/transcode"

import type writeMetadataToFiles from "./fileWriteWorker"
import { FileUpdateConfigSchema } from "./queue"

/**
 * Next.js app directory seems to have a bug where, in production,
 * a single module can be imported multiple times (breaking the module
 * cache) if it's depended on by different modules that end up in different
 * bundled chunks.
 *
 * This results in multiple instances of the module level values in this
 * module, all of which rely on being singletons to work correctly.
 */
declare global {
  // variables declared with const/let cannot be added to the global scope
  // eslint-disable-next-line no-var
  var fileWritePiscina: Piscina | undefined
}

const filename = join(
  cwd(),
  "file-write-dist",
  env.STORYTELLER_FILE_WRITE_WORKER,
)

let fileWritePiscina: Piscina
if (globalThis.fileWritePiscina) {
  fileWritePiscina = globalThis.fileWritePiscina
} else {
  fileWritePiscina = new Piscina({
    filename,
    minThreads: 0,
    maxThreads: 1,
    idleTimeout: 30_000,
    // In dev, we don't bundle packages in the worker.
    // These flags allow us to import directly from the
    // source typescript files for our own packages (e.g. @storyteller/epub)
    ...(env.NODE_ENV === "development" && {
      env: {
        ...process.env,
        NODE_OPTIONS:
          "--disable-warning=ExperimentalWarning --experimental-transform-types",
      },
    }),
  })
  globalThis.fileWritePiscina = fileWritePiscina
}

function watchedPaths(book: BookWithRelations): string[] {
  return [
    getInternalBookDirectory(book),
    book.ebook?.filepath,
    book.audiobook?.filepath,
    book.readaloud?.filepath,
  ].filter((path): path is string => !!path)
}

export async function runFileUpdateJob(job: Job): Promise<void> {
  const config = FileUpdateConfigSchema.parse(job.config)
  let book = job.bookUuid ? await getBook(job.bookUuid) : null
  if (!book) return

  using suppression = holdSuppression(watchedPaths(book))

  if (config.previousTitle !== null) {
    book = await renameBookAssets(
      { ...book, title: config.previousTitle },
      book,
    )
    suppression.add(...watchedPaths(book))
  }

  let renamed = 0
  for (const { from, to } of config.suffixRenames) {
    renamed += (await renameTranscodeOutputs(book.uuid, from, to)).renamed
  }
  if (renamed > 0) await rescanAudiobook(book.uuid)

  if (config.metadata) {
    const { failures, relations } = (await fileWritePiscina.run({
      bookUuid: book.uuid,
      textCover: config.textCover,
      audioCover: config.audioCover,
    } satisfies Parameters<typeof writeMetadataToFiles>[0])) as Awaited<
      ReturnType<typeof writeMetadataToFiles>
    >
    await updateBook(book.uuid, null, relations)
    if (failures.length) throw new Error(failures.join("; "))
  }
}
