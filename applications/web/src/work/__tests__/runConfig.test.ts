import { describe, expect, it } from "vitest"

import { SETTINGS_DEFAULTS, type Settings } from "@/database/settingsTypes"
import {
  CREDENTIAL_ENDPOINT_KEYS,
  type RunConfig,
  applyRunConfig,
  buildRunConfig,
} from "@/work/runConfig"

const settings: Settings = {
  ...SETTINGS_DEFAULTS,
  ctcServerUrl: "https://ctc.example.com",
  ctcServerApiKey: "stored-ctc-key",
  smtpPassword: "stored-smtp-password",
}

describe("buildRunConfig", () => {
  it("leaves every credential out of the job config, even one passed as an override", () => {
    const config = buildRunConfig(settings, "en", {
      ctcModel: "mms",
      ctcServerApiKey: "request-key",
    } as Partial<RunConfig>)

    expect(config.ctcModel).toBe("mms")
    expect(config.ctcServerUrl).toBe("https://ctc.example.com")
    for (const credential of Object.keys(CREDENTIAL_ENDPOINT_KEYS)) {
      expect(config).not.toHaveProperty(credential)
    }

    expect(JSON.stringify(config)).not.toMatch(/stored-|request-key/)
  })
})

describe("ctc server chunk size", () => {
  it("retains the configured value in the run config", () => {
    const config = buildRunConfig(
      { ...settings, ctcServerMaxChunkSize: 100_000_000 },
      "en",
    )

    expect(config.ctcServerMaxChunkSize).toBe(100_000_000)
  })
})

describe("applyRunConfig", () => {
  it("reads credentials from settings, not from the job config", () => {
    const config = {
      ...buildRunConfig(settings, "en"),
      ctcServerApiKey: "old-job-key",
    } as RunConfig

    const effective = applyRunConfig(
      { ...settings, ctcServerApiKey: "rotated-ctc-key" },
      config,
    )

    expect(effective.ctcServerApiKey).toBe("rotated-ctc-key")
    expect(effective.smtpPassword).toBe("stored-smtp-password")
  })

  it("withholds a credential when the job points its service somewhere else", () => {
    const config = buildRunConfig(settings, "en", {
      ctcServerUrl: "https://elsewhere.example",
    })

    const effective = applyRunConfig(settings, config)

    expect(effective.ctcServerUrl).toBe("https://elsewhere.example")
    expect(effective.ctcServerApiKey).toBeNull()
    expect(effective.smtpPassword).toBe("stored-smtp-password")
  })
})
