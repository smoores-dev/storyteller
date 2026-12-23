import { extname } from "node:path"

export type AudioFormat =
  | "unknown"
  | "wav"
  | "flac"
  | "opus"
  | "ogg"
  | "mp3"
  | "webm"
  | "m4a"
  | "aac"
  | "pcm"
  | "mp4"

export type AudioEncoding = "pcm_s16le" | "flac" | "opus" | "mp3" | "aac"

export interface AudioFormatInfo {
  format: AudioFormat
  sampleRate?: number
  channels?: number
  bitDepth?: number
}

const extensionToFormat: Record<string, AudioFormat> = {
  ".wav": "wav",
  ".wave": "wav",
  ".flac": "flac",
  ".opus": "opus",
  ".ogg": "ogg",
  ".mp3": "mp3",
  ".webm": "webm",
  ".m4a": "m4a",
  ".aac": "aac",
  ".pcm": "pcm",
  ".mp4": "mp4",
}

export function formatFromExtension(filepath: string): AudioFormat | null {
  const ext = extname(filepath).toLowerCase()
  return extensionToFormat[ext] ?? null
}

export function formatToExtension(format: AudioFormat): string {
  switch (format) {
    case "wav":
      return ".wav"
    case "flac":
      return ".flac"
    case "opus":
      return ".opus"
    case "ogg":
      return ".ogg"
    case "mp3":
      return ".mp3"
    case "webm":
      return ".webm"
    case "m4a":
      return ".m4a"
    case "aac":
      return ".aac"
    case "pcm":
      return ".pcm"
    case "mp4":
      return ".mp4"
    default:
      return ".unknown"
  }
}
