import assert from "node:assert"

import { describe, it } from "vitest"

import {
  AUDIO_IMPORT_STRATEGIES,
  ConfigFileSchema,
  DEFAULT_AUDIO_TRANSCODE_SUFFIX,
  ImportRuleSchema,
  SETTINGS_DEFAULTS,
  SettingsSchema,
} from "@/database/settingsTypes"

describe("audio import settings", () => {
  it("keeps the defaults schema-valid", () => {
    assert.ok(SettingsSchema.safeParse(SETTINGS_DEFAULTS).success)
  })

  it("defaults the CTC upload chunk size to automatic", () => {
    assert.strictEqual(SETTINGS_DEFAULTS.ctcServerMaxChunkSize, null)
    assert.ok(
      SettingsSchema.safeParse({
        ...SETTINGS_DEFAULTS,
        ctcServerMaxChunkSize: 100_000_000,
      }).success,
    )
    assert.ok(
      !SettingsSchema.safeParse({
        ...SETTINGS_DEFAULTS,
        ctcServerMaxChunkSize: 0,
      }).success,
    )
  })

  it("never transcodes at import unless the user opts in", () => {
    assert.strictEqual(SETTINGS_DEFAULTS.audioImportStrategy, "skip")
    assert.strictEqual(SETTINGS_DEFAULTS.codec, null)
    assert.strictEqual(SETTINGS_DEFAULTS.bitrate, null)
  })

  it("names the alongside transcode directory", () => {
    assert.strictEqual(
      SETTINGS_DEFAULTS.audioTranscodeSuffix,
      DEFAULT_AUDIO_TRANSCODE_SUFFIX,
    )
  })

  it("accepts a per-import-rule strategy override", () => {
    for (const strategy of AUDIO_IMPORT_STRATEGIES) {
      const rule = ImportRuleSchema.parse({
        kind: "watch",
        path: "/books",
        audioImportStrategy: strategy,
      })
      assert.strictEqual(rule.audioImportStrategy, strategy)
    }

    assert.strictEqual(
      ImportRuleSchema.parse({ kind: "watch", path: "/books" })
        .audioImportStrategy,
      undefined,
    )
  })

  it("accepts audio import settings in a config file", () => {
    const parsed = ConfigFileSchema.parse({
      audioImportStrategy: "replace",
      audioTranscodeSuffix: "_opus",
    })
    assert.strictEqual(parsed.audioImportStrategy, "replace")
    assert.strictEqual(parsed.audioTranscodeSuffix, "_opus")
  })
})
