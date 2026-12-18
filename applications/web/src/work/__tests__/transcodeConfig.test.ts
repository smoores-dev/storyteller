import { describe, expect, it } from "vitest"

import { setupTestDb } from "@/__tests__/harness/testDb"
import { getUploadAudioImportStrategy } from "@/work/transcodeConfig"

describe("getUploadAudioImportStrategy", () => {
  it.each([
    ["skip", "skip"],
    ["replace", "replace"],
    ["backup-and-convert", "replace"],
    ["convert-alongside", "replace"],
  ])("maps the %s setting to %s", async (setting, expected) => {
    using _db = setupTestDb({ audioImportStrategy: setting })
    expect(await getUploadAudioImportStrategy()).toBe(expected)
  })
})
