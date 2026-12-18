import { stat } from "node:fs/promises"
import { basename, extname, relative } from "node:path"

import {
  Contributor,
  Contributors,
  Link,
  Links,
  LocalizedString,
  Manifest,
  Metadata,
} from "@readium/shared"

import { toHref } from "@storyteller/align/process"
import { Audiobook, outputContainer } from "@storyteller/audiobooks"
import { MediaType } from "@storyteller/media-types"

import { getAudiobookTracks } from "@/assets/audiobooks.ts"
import { getMetadataFromAudiobook } from "@/assets/metadata"
import { getTrackChapters, getTrackInfo, lookupAudioMime } from "@/audio"
import { getSetting } from "@/database/settings"
import { getCoverUrl } from "@/store/urls"
import type { UUID } from "@/uuid"

export interface ManifestOptions {
  bookId: UUID
  updatedAt: Date
  title: string
  subtitle?: string
  description?: string
  language?: string
  baseUrl?: string
}

/**
 * create chapter filename for m4b chapters
 */
export function getChapterFilename(idx: number, codec: string | null) {
  const baseFilename = `${idx.toString().padStart(5, "0")}-${"1".padStart(5, "0")}`
  const outputExtension =
    outputContainer(codec, MediaType.MP4_AUDIO)?.extension ?? ".mp4"

  return {
    filename: `${baseFilename}${outputExtension}`,
    bare_filename: baseFilename,
    extension: outputExtension,
  }
}

/**
 * extract chapter id from chapter filename
 */
export function getChapterIdFromFilename(filename: string): number {
  const [id] = filename.split("-")
  return parseInt(id ?? "0", 10)
}

export function isChapterFilename(filename: string): boolean {
  return /^\d{5}-00001\.[A-Za-z0-9]+$/.test(basename(filename))
}

/**
 * create readium manifest for m4b audiobook file
 */
export async function createM4bManifest(
  m4bPath: string,
  options: ManifestOptions,
): Promise<Manifest> {
  using audiobook = await Audiobook.from(m4bPath)

  const [codec, metadata, chapters] = await Promise.all([
    getSetting("codec"),
    getMetadataFromAudiobook(audiobook),
    getTrackChapters(m4bPath),
  ])

  const links = new Links(
    chapters.map((chapter, idx) => {
      const filename = getChapterFilename(idx, codec ?? "mp3").filename
      const mimetype = lookupAudioMime(filename) ?? MediaType.OCTET_STREAM.mime
      return new Link({
        rels: new Set(["chapter"]),
        href: filename,
        type: mimetype,
        duration: chapter.endTime - chapter.startTime,
        title: chapter.title || `Track ${idx + 1}`,
      })
    }),
  )

  const subtitle = metadata.update?.subtitle ?? options.subtitle

  return new Manifest({
    metadata: new Metadata({
      title: new LocalizedString(metadata.update?.title ?? options.title),
      subtitle: new LocalizedString(subtitle ?? ""),
      description: metadata.update?.description ?? options.description ?? "",
      languages: options.language ? [options.language] : [],
      authors: new Contributors(
        metadata.relations.creators
          ?.filter((author) => author.role === "aut")
          .map(
            (author) =>
              new Contributor({ name: new LocalizedString(author.name) }),
          ) ?? [],
      ),
      narrators: new Contributors(
        metadata.relations.creators
          ?.filter((narrator) => narrator.role === "nrt")
          .map(
            (narrator) =>
              new Contributor({
                name: new LocalizedString(narrator.name),
              }),
          ) ?? [],
      ),
    }),
    links: new Links([
      new Link({
        rels: new Set(["self"]),
        href: `manifest.json`,
        type: MediaType.AUDIOBOOK_MANIFEST.mime,
      }),
      new Link({
        rels: new Set(["cover"]),
        href: getCoverUrl(options.bookId, {
          height: 1024,
          width: 1024,
          audio: true,
          updatedAt: new Date(),
        }),
        type: MediaType.JPEG.mime,
      }),
      new Link({
        rels: new Set(["alternate"]),
        href: `m4b`,
        type: MediaType.MP4_AUDIO.mime,
      }),
    ]),
    readingOrder: links,
    resources: links,
    toc: links,
  })
}

/**
 * create readium manifest for directory of audio files
 */
export async function createDirectoryManifest(
  dirPath: string,
  filepaths: string[],
  options: ManifestOptions,
): Promise<Manifest> {
  // gotta get that track info
  const tracks = await Promise.all(
    filepaths.map(async (filepath) => {
      const stats = await stat(filepath)
      const track = await getTrackInfo(filepath)
      return {
        ...track,
        size: stats.size,
        mimeType: lookupAudioMime(filepath) || MediaType.MPEG_AUDIO.mime,
        href: toHref(relative(dirPath, filepath)),
      }
    }),
  )

  const links = new Links(
    tracks.map((file, idx) => {
      return new Link({
        rels: new Set(["chapter"]),
        href: file.href,
        type: file.mimeType,
        title: `Track ${file.tags?.track ?? idx + 1}`,
        duration: file.duration,
        size: file.size,
        bitrate: file.bitRate,
      })
    }),
  )

  return new Manifest({
    metadata: new Metadata({
      title: new LocalizedString(options.title),
      subtitle: new LocalizedString(options.subtitle ?? ""),
      description: options.description ?? "",
      languages: options.language ? [options.language] : [],
      authors: new Contributors([]),
      narrators: new Contributors([]),
    }),
    links: new Links([
      new Link({
        rels: new Set(["self"]),
        href: `manifest.json`,
        type: MediaType.AUDIOBOOK_MANIFEST.mime,
      }),
      new Link({
        rels: new Set(["cover"]),
        href: getCoverUrl(options.bookId, {
          height: 1024,
          width: 1024,
          audio: true,
          updatedAt: options.updatedAt,
        }),
        type: MediaType.JPEG.mime,
      }),
    ]),
    readingOrder: links,
    resources: links,
    toc: links,
  })
}

/**
 * create readium manifest for audiobook directory
 * automatically detects whether it's a single m4b or directory of files
 */
export async function createAudiobookManifest(
  audiobookPath: string,
  options: ManifestOptions,
): Promise<Manifest> {
  const filepaths = await getAudiobookTracks(audiobookPath)

  // check for single m4b file
  const m4bFiles = filepaths.filter((f) => extname(f).toLowerCase() === ".m4b")

  if (m4bFiles.length === 1) {
    const m4bFile = m4bFiles[0]
    if (!m4bFile) {
      throw new Error("M4B file not found")
    }
    const chapters = await getTrackChapters(m4bFile)
    if (chapters.length) return createM4bManifest(m4bFile, options)
  }

  // fallback to directory-based manifest
  return createDirectoryManifest(audiobookPath, filepaths, options)
}
