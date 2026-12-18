import { readdir } from "node:fs/promises"
import { basename, extname, relative, resolve, sep } from "node:path"

import { isHiddenFile } from "@storyteller/fs"
import { MediaType } from "@storyteller/media-types"

export interface ListAudiobookFilesOptions {
  excludePaths?: string[] | null | undefined
}

/**
 * Lists the audio files of an audiobook directory, recursively, in playback
 * order. Hidden files and files covered by `excludePaths` — a file, or
 * everything underneath a directory — are ignored, and archive files are
 * ignored while any audio files are present. Throws when no audio files are
 * found; if archive files are present, the error says the audio may be
 * inside them.
 */
export async function listAudiobookFiles(
  dir: string,
  options?: ListAudiobookFilesOptions,
): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true })

  const excluded = (options?.excludePaths ?? []).map((filepath) =>
    resolve(filepath),
  )

  const archives: string[] = []
  const audioFiles: string[] = []

  for (const entry of entries) {
    if (isHiddenFile(entry)) continue

    const entryPath = resolve(dir, entry)
    if (
      excluded.some(
        (rule) => entryPath === rule || entryPath.startsWith(rule + sep),
      )
    ) {
      continue
    }

    const kind = MediaType.fromPath(entry)?.kind
    if (kind === "archive") {
      archives.push(entry)
    } else if (kind === "audio") {
      audioFiles.push(entry)
    }
  }

  if (audioFiles.length) {
    return audioFiles.toSorted(compareFilestems)
  }

  if (archives.length) {
    throw new Error(
      `Found no audio files in ${dir}, but found archive file(s) that may contain the audiobook files:\n${archives.map((archive) => `  ${archive}`).join("\n")}\nExtract the archive(s) and re-run.`,
    )
  }

  throw new Error(`Found no audio files in ${dir}.`)
}

/**
 * The cache-name stem for an audio file: its audiobook-relative path
 * without the extension, keeping the directory structure.
 */
export function emissionFilestem(relativePath: string): string {
  return relativePath.slice(
    0,
    relativePath.length - extname(relativePath).length,
  )
}

export function compareFilestems(a: string, b: string): number {
  return (
    emissionFilestem(a).localeCompare(emissionFilestem(b), undefined, {
      numeric: true,
    }) || a.localeCompare(b, undefined, { numeric: true })
  )
}

export function audioTrackName(
  audiofile: string,
  audiobookDir?: string | null,
): string {
  if (!audiobookDir) return basename(audiofile)
  return relative(audiobookDir, audiofile).split(sep).join("/")
}

export function toHref(relativePath: string): string {
  return relativePath.split(sep).map(encodeURIComponent).join("/")
}

export function readaloudAudioHref(
  audiofile: string,
  audiobookDir: string | null,
): string {
  const relativePath = audiobookDir
    ? relative(audiobookDir, audiofile)
    : basename(audiofile)
  return `Audio/${toHref(relativePath)}`
}
