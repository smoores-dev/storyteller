import assert from "node:assert"

import { describe, it } from "vitest"

import { seedBooks, setupTestDb } from "@/__tests__/harness/testDb"
import { createDebugBundleManifest } from "@/assets/debugBundle"
import { replaceAlignmentDecisions } from "@/database/alignmentDecisions"
import {
  type LegacyReport,
  createAlignmentReport,
} from "@/database/alignmentReports"
import { getBook } from "@/database/books"
import { createJob } from "@/database/jobs"
import { getSettings } from "@/database/settings"
import { type UUID } from "@/uuid"
import { getCurrentVersion } from "@/versions"
import { buildRunConfig } from "@/work/runConfig"

const makeReport = (): LegacyReport => ({
  chapters: [],
  unalignedChapters: [],
  audioFiles: [],
  unalignedAudioFiles: [],
})

describe("createDebugBundleManifest", () => {
  it("records the alignment job's settings, current settings, and decisions without secrets", async () => {
    using ctx = setupTestDb({
      ctcModel: "mms",
      ctcServerUrl: "https://ctc.example.com",
    })
    const [bookUuid] = seedBooks(ctx, [{ title: "Book" }]) as UUID[]

    const job = await createJob({
      type: "book_align",
      bookUuid: bookUuid!,
      restart: false,
      position: 0,
      config: buildRunConfig(await getSettings(), "de", {
        ctcModel: "quartznet15x5",
        ctcServerUrl: "https://ctc.example.com",
        ctcServerApiKey: "secret-key",
        openAiApiKey: "secret-openai-key",
      }),
    })
    await createAlignmentReport({
      bookUuid: bookUuid!,
      jobUuid: job.uuid,
      report: makeReport(),
    })
    await replaceAlignmentDecisions(bookUuid!, {
      chapters: { "ch1.xhtml": "excluded" },
      audio: [],
    })

    const book = await getBook(bookUuid!)
    assert.ok(book)
    const manifest = await createDebugBundleManifest(book)

    assert.strictEqual(manifest.bookId, bookUuid)
    assert.strictEqual(manifest.title, "Book")
    assert.strictEqual(manifest.storytellerVersion, getCurrentVersion())
    assert.strictEqual(
      manifest.alignment.jobSettings?.ctcModel,
      "quartznet15x5",
    )
    assert.strictEqual(manifest.alignment.jobSettings.language, "de")
    assert.ok(manifest.alignment.reportCreatedAt)
    assert.strictEqual(manifest.currentSettings.ctcModel, "mms")
    assert.deepStrictEqual(manifest.decisions, {
      chapters: { "ch1.xhtml": "excluded" },
      audio: [],
    })

    const serialized = JSON.stringify(manifest)
    for (const secret of [
      "secret-key",
      "secret-openai-key",
      "ctc.example.com",
    ]) {
      assert.ok(!serialized.includes(secret), `bundle.json leaks ${secret}`)
    }
  })

  it("has no job settings when the report has no job", async () => {
    using ctx = setupTestDb()
    const [bookUuid] = seedBooks(ctx, [{ title: "Book" }]) as UUID[]
    await createAlignmentReport({
      bookUuid: bookUuid!,
      jobUuid: null,
      report: makeReport(),
    })

    const book = await getBook(bookUuid!)
    assert.ok(book)
    const manifest = await createDebugBundleManifest(book)

    assert.strictEqual(manifest.alignment.jobSettings, null)
    assert.ok(manifest.alignment.reportCreatedAt)
  })
})
