import { z } from "zod"

import { type Settings } from "@/apiModels"
import {
  type EncryptedSettingKey,
  SettingsSchema,
} from "@/database/settingsTypes"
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
  "ctcServerMaxChunkSize",
] as const satisfies (keyof Settings)[]

type RunConfigSettingKey = (typeof RUN_CONFIG_SETTING_KEYS)[number]

export const CREDENTIAL_ENDPOINT_KEYS = {
  ctcServerApiKey: ["ctcServerUrl"],
} as const satisfies Partial<
  Record<EncryptedSettingKey, readonly RunConfigSettingKey[]>
>

type CredentialKey = keyof typeof CREDENTIAL_ENDPOINT_KEYS

export const RunConfigSchema = SettingsSchema.pick(
  Object.fromEntries(RUN_CONFIG_SETTING_KEYS.map((k) => [k, true])) as {
    [K in RunConfigSettingKey]: true
  },
).extend({
  language: z.string().nullable(),
})

export type RunConfig = z.infer<typeof RunConfigSchema>

export const RUN_CONFIG_OVERRIDE_KEYS = [
  "language",
  "ctcEngine",
  "ctcDevice",
  "ctcModel",
  "ctcDtype",
  "ctcBatchSize",
  "alignmentGranularity",
  "alignmentAutoExclude",
] as const satisfies (keyof RunConfig)[]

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

export function applyRunConfig(settings: Settings, config: RunConfig | null) {
  if (!config) {
    return settings
  }

  const effective = { ...settings, ...config }
  for (const [credential, endpoints] of Object.entries(
    CREDENTIAL_ENDPOINT_KEYS,
  ) as [CredentialKey, readonly RunConfigSettingKey[]][]) {
    effective[credential] = endpoints.every(
      (key) => effective[key] === settings[key],
    )
      ? settings[credential]
      : null
  }

  return effective
}
