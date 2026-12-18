import { z } from "zod"

import { type Settings } from "@/apiModels"
import { SettingsSchema } from "@/database/settingsTypes"
import type { TranscodeJobConfig } from "@/work/transcodeConfig"
import type { FileUpdateConfig } from "@/writeToFiles/queue"

export const RUN_CONFIG_SETTING_KEYS = [
  "ctcEngine",
  "ctcDevice",
  "ctcModel",
  "ctcDtype",
  "ctcBatchSize",
  "alignmentGranularity",
  "alignmentAutoExclude",
  "ctcServerUrl",
  "ctcServerApiKey",
] as const satisfies (keyof Settings)[]

export const RunConfigSchema = SettingsSchema.pick(
  Object.fromEntries(RUN_CONFIG_SETTING_KEYS.map((k) => [k, true])) as {
    [K in (typeof RUN_CONFIG_SETTING_KEYS)[number]]: true
  },
).extend({
  language: z.string().nullable(),
})

export type RunConfig = z.infer<typeof RunConfigSchema>

export type RunConfigSummary = Pick<
  RunConfig,
  "ctcEngine" | "ctcModel" | "language"
>

export function summarizeRunConfig(
  config: RunConfig | TranscodeJobConfig | FileUpdateConfig | null,
): RunConfigSummary | null {
  if (!config || !("ctcEngine" in config)) return null
  return {
    ctcEngine: config.ctcEngine,
    ctcModel: config.ctcModel,
    language: config.language,
  }
}

export function buildRunConfig(
  settings: Settings,
  bookLanguage: string | null,
  overrides: Partial<RunConfig> = {},
): RunConfig {
  const base: Record<string, unknown> = { language: bookLanguage }
  for (const key of RUN_CONFIG_SETTING_KEYS) {
    base[key] = settings[key]
  }
  return RunConfigSchema.parse({ ...base, ...overrides })
}
