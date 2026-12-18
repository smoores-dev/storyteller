import { Epub } from "@storyteller/epub"

import { deleteCachedCoverImages } from "@/assets/fs"
import {
  fingerprintAudiobookDirectory,
  fingerprintFile,
} from "@/assets/library/fingerprint"
import {
  writeMetadataToAudiobook,
  writeMetadataToEpub,
} from "@/assets/metadata"
import { type BookRelationsUpdate, getBookOrThrow } from "@/database/books"
import { readImageBlob } from "@/images/store"
import { logger } from "@/logging"
import { type UUID } from "@/uuid"

import { type FileUpdateConfig } from "./queue"

async function loadCover(cover: FileUpdateConfig["textCover"]) {
  if (!cover) return undefined
  const data = await readImageBlob(cover.sha256)
  if (!data) throw new Error(`Cover image ${cover.sha256} no longer exists`)
  return new File([new Uint8Array(data)], cover.name, { type: cover.mimeType })
}

if (process.env["DEBUG_FILE_WRITE_WORKER"] === "true") {
  void import("node:inspector").then(({ default: inspector }) =>
    inspector.open(9232, "0.0.0.0", true),
  )
}
export default async function writeMetadataToFiles({
  bookUuid,
  ...covers
}: {
  bookUuid: UUID
  textCover: FileUpdateConfig["textCover"]
  audioCover: FileUpdateConfig["audioCover"]
}): Promise<{ failures: string[]; relations: BookRelationsUpdate }> {
  const relations: BookRelationsUpdate = {}
  const failures: string[] = []
  function fail(format: string, err: unknown) {
    failures.push(
      `${format}: ${err instanceof Error ? err.message : String(err)}`,
    )
  }
  const book = await getBookOrThrow(bookUuid)
  const textCover = await loadCover(covers.textCover)
  const audioCover = await loadCover(covers.audioCover)

  if (book.ebook && !book.ebook.missing) {
    logger.info(`Writing metadata to epub ${book.title} ${book.assetDir}`)
    try {
      using epub = await Epub.from(book.ebook.filepath)
      await writeMetadataToEpub(book, epub, { textCover, format: "ebook" })
      await epub.saveAndClose()
      logger.info("Epub saved")

      const { fileSize, fingerprint } = await fingerprintFile(
        book.ebook.filepath,
      )
      relations.ebook = {
        filepath: book.ebook.filepath,
        fileSize,
        fingerprint,
      }
    } catch (e) {
      logger.error({
        err: e,
        msg: `Failed to write metadata to epub ${book.title} ${book.assetDir}, skipping`,
      })
      fail("ebook", e)
    }
  }

  if (book.audiobook && !book.audiobook.missing) {
    logger.info(`Writing metadata to audiobook ${book.title} ${book.assetDir}`)
    try {
      await writeMetadataToAudiobook(book, audioCover)
      logger.info("Audiobook saved")
    } catch (e) {
      logger.error({
        err: e,
        msg: `Failed to write metadata to audiobook ${book.title} ${book.assetDir}, skipping`,
      })
      fail("audiobook", e)
    }

    try {
      const { fileSize, fingerprint } = await fingerprintAudiobookDirectory(
        book.audiobook.filepath,
      )
      relations.audiobook = {
        filepath: book.audiobook.filepath,
        fileSize,
        fingerprint,
      }
    } catch (e) {
      logger.error({
        err: e,
        msg: `Failed to update audiobook hash for ${book.title} ${book.assetDir}`,
      })
    }
  }

  if (book.readaloud?.filepath && !book.readaloud.missing) {
    logger.info(`Writing metadata to readaloud ${book.title} ${book.assetDir}`)
    try {
      using epub = await Epub.from(book.readaloud.filepath)
      await writeMetadataToEpub(book, epub, {
        textCover,
        audioCover,
        format: "readaloud",
      })
      await epub.saveAndClose()
      logger.info("Readaloud saved")

      const { fileSize, fingerprint } = await fingerprintFile(
        book.readaloud.filepath,
      )
      relations.readaloud = {
        filepath: book.readaloud.filepath,
        fileSize,
        fingerprint,
        currentStage: book.readaloud.currentStage,
      }
    } catch (e) {
      logger.error({
        msg: `Failed to write metadata to readaloud ${book.title} ${book.assetDir}, skipping`,
        err: e,
      })
      fail("readaloud", e)
    }
  }

  if (textCover || audioCover) {
    try {
      await deleteCachedCoverImages(bookUuid)
    } catch (e) {
      logger.error({
        msg: "Failed to delete cached cover images",
        bookUuid,
        err: e,
      })
    }
  }

  return { failures, relations }
}
