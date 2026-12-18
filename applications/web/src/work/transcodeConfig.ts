import { z } from "zod"

import { getSetting, getSettings } from "@/database/settings"
import {
  type AudioImportStrategy,
  AudioImportStrategySchema,
  AudioTranscodeSuffixSchema,
  resolveTranscodeSuffix,
} from "@/database/settingsTypes"

export const TranscodeJobConfigSchema = z.object({
  strategy: AudioImportStrategySchema,
  codec: z.string(),
  bitrate: z.string().nullable(),
  suffix: AudioTranscodeSuffixSchema,
  parallelism: z.number(),
})

export type TranscodeJobConfig = z.infer<typeof TranscodeJobConfigSchema>

export async function buildTranscodeConfig(
  strategyOverride?: AudioImportStrategy | null,
): Promise<TranscodeJobConfig | null> {
  const settings = await getSettings()
  const strategy = strategyOverride ?? settings.audioImportStrategy
  if (strategy === "skip" || settings.codec == null) return null

  return {
    strategy,
    codec: settings.codec,
    bitrate: settings.bitrate,
    suffix: resolveTranscodeSuffix(settings.audioTranscodeSuffix),
    parallelism: settings.parallelTranscodes,
  }
}

export async function getUploadAudioImportStrategy(): Promise<AudioImportStrategy> {
  const strategy = await getSetting("audioImportStrategy")
  return strategy === "skip" ? "skip" : "replace"
}
