import { isVideoFile } from "./config"

export type MediaKind = "image" | "video"

export const VIDEO_ACCEPT = "video/mp4,video/webm,.mp4,.webm"
export const MEDIA_ACCEPT = `image/*,${VIDEO_ACCEPT}`

const MB = 1024 * 1024

const SIZE_LIMITS = { image: 1 * MB, video: 5 * MB, other: 5 * MB }

export const FFMPEG_HINT =
  "ffmpeg -i input.mov -vf scale=1280:-2 -crf 28 -movflags +faststart output.mp4"

export function mediaKindOf(file: File): MediaKind | null {
  if (file.type.startsWith("image/")) {
    return "image"
  }

  if (file.type.startsWith("video/") || isVideoFile(file.name)) {
    return "video"
  }

  return null
}

export function isPlayableVideo(file: File): boolean {
  return (
    isVideoFile(file.name) ||
    file.type === "video/mp4" ||
    file.type === "video/webm"
  )
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < MB) {
    return `${Math.round(bytes / 1024)} KB`
  }

  return `${(bytes / MB).toFixed(1)} MB`
}

export function sizeWarning(file: File): string | null {
  const kind = mediaKindOf(file) ?? "other"
  if (file.size <= SIZE_LIMITS[kind]) {
    return null
  }

  const size = formatBytes(file.size)
  const limit = formatBytes(SIZE_LIMITS[kind])
  if (kind === "video") {
    return `${size} is large for a video. Everything committed stays in the repository forever, so aim for under ${limit}. Trim it, scale it down to 1280 pixels wide or save it as WebM.`
  }

  if (kind === "image") {
    return `${size} is large for an image. Aim for under ${limit}. Screenshots saved as WebP are usually much smaller.`
  }

  return `${size} is a large file. Everything committed stays in the repository forever, so only add it if the docs need it.`
}

export function mediaSnippet(kind: MediaKind, url: string, alt: string) {
  if (kind === "video") {
    return `<video src="${url}" controls></video>`
  }

  return `![${alt}](${url})`
}
