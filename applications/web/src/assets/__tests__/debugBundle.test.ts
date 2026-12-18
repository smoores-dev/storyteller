import assert from "node:assert"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buffer } from "node:stream/consumers"

import { describe, expect, it } from "vitest"
import { fromBuffer } from "yauzl"

import { seedBooks, setupTestDb } from "@/__tests__/harness/testDb"
import {
  createDebugBundle,
  createDebugBundleManifest,
} from "@/assets/debugBundle"
import { replaceAlignmentDecisions } from "@/database/alignmentDecisions"
import {
  type LegacyReport,
  createAlignmentReport,
} from "@/database/alignmentReports"
import { getBook } from "@/database/books"
import { addIgnoreRule } from "@/database/importRules"
import { createJob } from "@/database/jobs"
import { getSettings, updateSettings } from "@/database/settings"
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
    await updateSettings({
      ...(await getSettings()),
      ctcServerApiKey: "secret-key",
    })
    assert.strictEqual((await getSettings()).ctcServerApiKey, "secret-key")

    const job = await createJob({
      type: "book_align",
      bookUuid: bookUuid!,
      restart: false,
      position: 0,
      config: buildRunConfig(await getSettings(), "de", {
        ctcModel: "quartznet15x5",
        ctcServerUrl: "https://ctc.example.com",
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
    for (const secret of ["secret-key", "ctc.example.com"]) {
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

function zipEntryNames(zip: Buffer): Promise<string[]> {
  return new Promise((resolve, reject) => {
    fromBuffer(zip, (error, zipfile) => {
      if (error) {
        reject(error)
        return
      }
      const names: string[] = []
      zipfile.on("entry", (entry: { fileName: string }) => {
        names.push(entry.fileName)
      })
      zipfile.on("end", () => {
        resolve(names)
      })
      zipfile.on("error", reject)
    })
  })
}

describe("createDebugBundle", () => {
  it("leaves out originals that were transcoded alongside", async () => {
    using ctx = setupTestDb()
    const dir = await mkdtemp(join(tmpdir(), "debug-bundle-"))
    try {
      await mkdir(join(dir, "CD1"))
      await writeFile(join(dir, "CD1", "01.mp3"), "original")
      await writeFile(join(dir, "CD1", "01_transcoded.m4b"), "output")
      await addIgnoreRule(join(dir, "CD1", "01.mp3"), {
        source: "import-backup",
      })
      const [bookUuid] = seedBooks(ctx, [
        { title: "Alongside bundle", audiobook: dir },
      ]) as UUID[]

      const book = await getBook(bookUuid!)
      const { stream } = await createDebugBundle(book!)
      const names = await zipEntryNames(await buffer(stream))

      expect(names.filter((name) => name.startsWith("audiobook/"))).toEqual([
        "audiobook/CD1/01_transcoded.m4b",
      ])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("still builds a bundle when the audiobook folder is gone", async () => {
    using ctx = setupTestDb()
    const [bookUuid] = seedBooks(ctx, [
      { title: "Missing audio bundle", audiobook: "/nonexistent/audio" },
    ]) as UUID[]

    const book = await getBook(bookUuid!)
    const { stream } = await createDebugBundle(book!)

    expect(await zipEntryNames(await buffer(stream))).toContain("bundle.json")
  })
})
