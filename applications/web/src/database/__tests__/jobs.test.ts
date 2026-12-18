import { describe, expect, it } from "vitest"

import { seedBooks, setupTestDb } from "@/__tests__/harness/testDb"
import { createJob } from "@/database/jobs"
import { getSettings } from "@/database/settings"
import { type UUID } from "@/uuid"
import { type RunConfig, buildRunConfig } from "@/work/runConfig"

describe("createJob", () => {
  it("never writes a credential into the job's stored config", async () => {
    using ctx = setupTestDb()
    const bookUuid = seedBooks(ctx, [{ title: "Book" }])[0] as UUID

    const job = await createJob({
      type: "book_align",
      bookUuid,
      restart: false,
      position: 0,
      config: {
        ...buildRunConfig(await getSettings(), "en"),
        openAiApiKey: "secret-openai-key",
      } as RunConfig,
    })

    const row = ctx.sqlite
      .prepare("SELECT config FROM job WHERE uuid = ?")
      .get(job.uuid) as { config: string }

    expect(JSON.parse(row.config)).toMatchObject({ language: "en" })
    expect(row.config).not.toContain("openAiApiKey")
    expect(row.config).not.toContain("secret-openai-key")
  })
})
