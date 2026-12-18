import { z } from "zod"

import { type Image } from "@/database/images"
import { mergeFileUpdateJob } from "@/database/jobs"
import { logger } from "@/logging"
import { type UUID } from "@/uuid"

const CoverSchema = z.object({
  sha256: z.string(),
  name: z.string(),
  mimeType: z.string(),
})

export const FileUpdateConfigSchema = z.object({
  previousTitle: z.string().nullable().default(null),
  suffixRenames: z
    .array(z.object({ from: z.string(), to: z.string() }))
    .default([]),
  metadata: z.boolean().default(false),
  textCover: CoverSchema.nullable().default(null),
  audioCover: CoverSchema.nullable().default(null),
})

export type FileUpdateConfig = z.infer<typeof FileUpdateConfigSchema>

type CoverImage = Pick<Image, "sha256" | "mimeType" | "sourceName">

function toCover(image: CoverImage | null | undefined) {
  if (!image) return null
  return {
    sha256: image.sha256,
    name: image.sourceName ?? "",
    mimeType: image.mimeType,
  }
}

function mergeConfigs(
  existing: FileUpdateConfig,
  added: FileUpdateConfig,
): FileUpdateConfig {
  return {
    previousTitle: existing.previousTitle ?? added.previousTitle,
    suffixRenames: [...existing.suffixRenames, ...added.suffixRenames],
    metadata: existing.metadata || added.metadata,
    textCover: added.textCover ?? existing.textCover,
    audioCover: added.audioCover ?? existing.audioCover,
  }
}

export async function queueFileUpdate(
  bookUuid: UUID,
  update: Partial<FileUpdateConfig>,
): Promise<void> {
  const added = FileUpdateConfigSchema.parse(update)
  await mergeFileUpdateJob(bookUuid, (existing) => {
    const parsed = FileUpdateConfigSchema.safeParse(existing)
    return parsed.success ? mergeConfigs(parsed.data, added) : added
  })
  globalThis.wakeJobQueue?.()
}

export async function queueWritesToFiles(
  bookUuid: UUID,
  covers: {
    text?: CoverImage | null | undefined
    audio?: CoverImage | null | undefined
  } = {},
): Promise<void> {
  try {
    await queueFileUpdate(bookUuid, {
      metadata: true,
      textCover: toCover(covers.text),
      audioCover: toCover(covers.audio),
    })
  } catch (err) {
    logger.error({ msg: `Failed to queue file updates for ${bookUuid}`, err })
  }
}
