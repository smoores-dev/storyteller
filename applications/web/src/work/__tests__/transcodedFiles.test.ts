import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises"
import { basename, dirname, join } from "node:path"
import { promisify } from "node:util"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { hashAudioStream } from "@storyteller/align/process"
import { getTrackMetadata, writeTrackMetadata } from "@storyteller/audiobooks"

import {
  seedUser,
  setupTestDb,
  type TestDbContext,
} from "@/__tests__/harness/testDb"
import { getAudiobookTracks } from "@/assets/audiobooks"
import { changeBookAssetDir, relocateToInternal } from "@/assets/fs"
import { fingerprintAudiobookDirectory } from "@/assets/library/fingerprint"
import { renameTranscodeOutputs } from "@/assets/library/transcodeSuffix"
import { getEmissionsFilepath, getInternalBookDirectory } from "@/assets/paths"
import { createBook, getBook, updateBook } from "@/database/books"
import { getIgnorePaths } from "@/database/importRules"
import { getJob } from "@/database/jobs"
import { getPosition, upsertPosition } from "@/database/positions"
import {
  getProgressionDocument,
  upsertProgression,
} from "@/database/progressions"
import { ASSETS_DIR } from "@/directories"
import { type JobEvent, JobEvents } from "@/jobEvents"
import { ACTIVE_JOB_STATUSES, type JobStatus } from "@/jobStatuses"
import { UriReference } from "@/progress/uriReference"
import { type UUID } from "@/uuid"
import { enqueueBookTranscode } from "@/work/distributor"
import { type TranscodeJobConfig } from "@/work/transcodeConfig"

const execFileAsync = promisify(execFile)

let ctx!: TestDbContext
let dir!: string

async function makeAudio(name: string, frequency = 440): Promise<string> {
  const filepath = join(dir, name)
  await execFileAsync("ffmpeg", [
    "-nostdin",
    "-y",
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=${frequency}:sample_rate=44100:duration=2`,
    ...(name.endsWith(".mp3")
      ? ["-c:a", "libmp3lame", "-b:a", "64k"]
      : ["-c:a", "aac", "-f", "mp4"]),
    filepath,
  ])
  return filepath
}

async function insertBook(title: string): Promise<UUID> {
  const book = await createBook({ title }, { audiobook: { filepath: dir } })
  return book.uuid
}

async function transcode(
  bookUuid: UUID,
  overrides: Partial<TranscodeJobConfig>,
) {
  const { uuid } = await enqueueBookTranscode(bookUuid, {
    strategy: "convert-alongside",
    codec: "libopus",
    bitrate: "64K",
    suffix: "_transcoded",
    parallelism: 1,
    ...overrides,
  })
  for (let attempt = 0; attempt < 600; attempt++) {
    const job = await getJob(uuid)
    if (
      job &&
      !(ACTIVE_JOB_STATUSES as readonly JobStatus[]).includes(job.status)
    ) {
      return job
    }
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error("timed out waiting for the job to finish")
}

async function names() {
  return (await readdir(dir)).toSorted()
}

beforeEach(async () => {
  ctx = setupTestDb()
  await mkdir(dirname(ASSETS_DIR), { recursive: true })
  dir = await mkdtemp(join(dirname(ASSETS_DIR), "transcoded-files-"))
})

afterEach(async () => {
  ctx[Symbol.dispose]()
  await rm(dir, { recursive: true, force: true })
})

describe("convert-alongside", () => {
  it("keeps the outputs when the originals are gone", async () => {
    const source = await makeAudio("book.mp3")
    const bookUuid = await insertBook("Orphaned outputs")
    expect((await transcode(bookUuid, {})).status).toBe("DONE")
    await rm(source)
    const before = await readFile(join(dir, "book_transcoded.m4b"))

    const job = await transcode(bookUuid, { bitrate: "32K" })

    expect(job.status).toBe("DONE")
    expect(await names()).toEqual(["book_transcoded.m4b"])
    expect(
      (await readFile(join(dir, "book_transcoded.m4b"))).equals(before),
    ).toBe(true)
  })

  it("never deletes a user's file that ends in the suffix", async () => {
    await makeAudio("book.mp3")
    const own = await makeAudio("book_transcoded.m4b", 880)
    const before = await readFile(own)
    const bookUuid = await insertBook("Own suffixed file")

    const job = await transcode(bookUuid, {})

    expect(job.status).toBe("ERROR")
    expect(job.error).toContain("did not create")
    expect((await readFile(own)).equals(before)).toBe(true)
    expect(await names()).toEqual(["book.mp3", "book_transcoded.m4b"])
  })

  it("replaces outputs that carry a previous suffix", async () => {
    await makeAudio("book.mp3")
    const bookUuid = await insertBook("Changed suffix")
    await transcode(bookUuid, {})

    const job = await transcode(bookUuid, { suffix: "_opus" })

    expect(job.status).toBe("DONE")
    expect(await names()).toEqual(["book.mp3", "book_opus.m4b"])
    expect(await getAudiobookTracks(dir)).toEqual([join(dir, "book_opus.m4b")])
  })

  it("treats an output the user swapped out as an original", async () => {
    await makeAudio("book.mp3")
    const bookUuid = await insertBook("Swapped output")
    await transcode(bookUuid, {})
    const own = await makeAudio("book_transcoded.m4b", 880)
    const before = await readFile(own)

    const job = await transcode(bookUuid, { suffix: "_opus" })

    expect(job.status).toBe("DONE")
    expect((await readFile(own)).equals(before)).toBe(true)
  })

  it("leaves the book untouched until every file is transcoded", async () => {
    await makeAudio("one.mp3")
    await makeAudio("two.mp3", 880)
    const bookUuid = await insertBook("Untouched while transcoding")
    const seen: { files: string[]; tracks: string[] }[] = []
    const inspections: Promise<void>[] = []
    function onJobEvent(event: JobEvent) {
      if (event.type !== "jobUpdated" || event.payload.status !== "RUNNING") {
        return
      }
      inspections.push(
        Promise.all([names(), getAudiobookTracks(dir)]).then(
          ([files, tracks]) => {
            seen.push({ files, tracks: tracks.map((t) => basename(t)) })
          },
        ),
      )
    }

    for (const bitrate of ["64K", "16K"]) {
      const files = await names()
      const tracks = (await getAudiobookTracks(dir)).map((t) => basename(t))
      seen.length = 0
      JobEvents.on("message", onJobEvent)
      const job = await transcode(bookUuid, { bitrate })
      JobEvents.off("message", onJobEvent)
      await Promise.all(inspections)

      expect(job.status).toBe("DONE")
      expect(seen[0]).toEqual({ files, tracks })
      expect(await names()).toEqual([
        "one.mp3",
        "one_transcoded.m4b",
        "two.mp3",
        "two_transcoded.m4b",
      ])
      expect(await getAudiobookTracks(dir)).toEqual([
        join(dir, "one_transcoded.m4b"),
        join(dir, "two_transcoded.m4b"),
      ])
    }
  })

  it("keeps the working files when a transcode fails partway", async () => {
    await makeAudio("one.mp3")
    const bookUuid = await insertBook("Fails partway")
    await transcode(bookUuid, {})
    await writeFile(join(dir, "two.mp3"), "not audio")
    const before = await readFile(join(dir, "one_transcoded.m4b"))

    const job = await transcode(bookUuid, { bitrate: "16K" })

    expect(job.status).toBe("ERROR")
    expect(await names()).toEqual(["one.mp3", "one_transcoded.m4b", "two.mp3"])
    expect(
      (await readFile(join(dir, "one_transcoded.m4b"))).equals(before),
    ).toBe(true)
    expect(await getAudiobookTracks(dir)).not.toContain(join(dir, "one.mp3"))
  })

  it("finishes a swap that was interrupted", async () => {
    await makeAudio("book.mp3")
    const bookUuid = await insertBook("Interrupted swap")
    await transcode(bookUuid, {})
    await ctx.db
      .updateTable("transcodedFile")
      .set({ audioHash: null })
      .execute()
    await ctx.db.deleteFrom("importRule").execute()

    const job = await transcode(bookUuid, {})

    expect(job.status).toBe("DONE")
    expect(await names()).toEqual(["book.mp3", "book_transcoded.m4b"])
    expect(await getAudiobookTracks(dir)).toEqual([
      join(dir, "book_transcoded.m4b"),
    ])
  })

  it("rejects a suffix that contains a path separator", async () => {
    await makeAudio("book.mp3")
    const bookUuid = await insertBook("Slash suffix")

    const job = await transcode(bookUuid, { suffix: "/opus" })

    expect(job.status).toBe("ERROR")
    expect(await names()).toEqual(["book.mp3"])
  })
})

describe("backup-and-convert", () => {
  it("transcodes again from the backup, even after a tag edit", async () => {
    const original = await readFile(await makeAudio("book.m4b"))
    const bookUuid = await insertBook("Repeated backup")
    const strategy = "backup-and-convert"
    await transcode(bookUuid, { strategy })
    const output = join(dir, "book.m4b")
    const info = await getTrackMetadata(output)
    await writeTrackMetadata(output, {
      ...info,
      tags: { ...info.tags, title: "Edited" },
    })
    const firstHash = await hashAudioStream(output)

    const job = await transcode(bookUuid, { strategy, bitrate: "16K" })

    expect(job.status).toBe("DONE")
    expect(await names()).toEqual([".book_backup.m4b", "book.m4b"])
    expect(
      (await readFile(join(dir, ".book_backup.m4b"))).equals(original),
    ).toBe(true)
    expect(await hashAudioStream(output)).not.toBe(firstHash)

    const again = await transcode(bookUuid, { strategy, codec: "aac" })
    expect(again.status).toBe("DONE")
    expect(await names()).toEqual([".book_backup.m4b", "book.m4b"])
  })

  it("backs up a newly supplied file without touching the old backup", async () => {
    const original = await readFile(await makeAudio("book.m4b"))
    const bookUuid = await insertBook("New recording")
    const strategy = "backup-and-convert"
    await transcode(bookUuid, { strategy })
    const replacement = await readFile(await makeAudio("book.m4b", 880))

    const job = await transcode(bookUuid, { strategy })

    expect(job.status).toBe("DONE")
    expect(await names()).toEqual([
      ".book_backup.m4b",
      ".book_backup_2.m4b",
      "book.m4b",
    ])
    expect(
      (await readFile(join(dir, ".book_backup.m4b"))).equals(original),
    ).toBe(true)
    expect(
      (await readFile(join(dir, ".book_backup_2.m4b"))).equals(replacement),
    ).toBe(true)
  })

  it("keeps an earlier backup when the strategy becomes replace", async () => {
    const original = await readFile(await makeAudio("book.m4b"))
    const bookUuid = await insertBook("Backup then replace")
    await transcode(bookUuid, { strategy: "backup-and-convert" })

    await transcode(bookUuid, { strategy: "replace", bitrate: "16K" })

    expect(await names()).toEqual([".book_backup.m4b", "book.m4b"])
    expect(
      (await readFile(join(dir, ".book_backup.m4b"))).equals(original),
    ).toBe(true)
  })
})

describe("emissions after transcoding", () => {
  let emissions!: string

  async function insertWithEmissions(title: string, audioHash: string) {
    const bookUuid = await insertBook(title)
    emissions = getEmissionsFilepath((await getBook(bookUuid))!)
    await mkdir(emissions, { recursive: true })
    await writeFile(join(emissions, "book.emissions"), "cached")
    await writeFile(
      join(emissions, "book.identity"),
      JSON.stringify({ engine: "ctc-local", audioHash }),
    )
    return bookUuid
  }

  async function identity() {
    return JSON.parse(
      await readFile(join(emissions, "book.identity"), "utf-8"),
    ) as Record<string, unknown>
  }

  afterEach(async () => {
    await rm(emissions, { recursive: true, force: true })
  })

  it.each(["replace", "backup-and-convert"] as const)(
    "keeps them usable with %s, including a repeat run",
    async (strategy) => {
      const source = await makeAudio("book.mp3")
      const bookUuid = await insertWithEmissions(
        `Emissions ${strategy}`,
        await hashAudioStream(source),
      )

      for (const bitrate of ["64K", "16K"]) {
        const job = await transcode(bookUuid, {
          strategy,
          codec: "aac",
          bitrate,
        })
        expect(job.status).toBe("DONE")
        expect(await identity()).toEqual({
          engine: "ctc-local",
          audioHash: await hashAudioStream(join(dir, "book.m4b")),
        })
      }
    },
  )

  async function expectUsable(stem: string) {
    expect((await readdir(emissions)).toSorted()).toEqual([
      `${stem}.emissions`,
      `${stem}.identity`,
    ])
    const { audioHash } = JSON.parse(
      await readFile(join(emissions, `${stem}.identity`), "utf-8"),
    ) as { audioHash: string }
    const [track] = await getAudiobookTracks(dir)
    expect(track).toContain(`${stem}.`)
    expect(audioHash).toBe(await hashAudioStream(track))
  }

  it("moves them to alongside outputs, across repeat runs", async () => {
    const source = await makeAudio("book.mp3")
    const bookUuid = await insertWithEmissions(
      "Emissions alongside",
      await hashAudioStream(source),
    )

    await transcode(bookUuid, {})
    await expectUsable("book_transcoded")
    await transcode(bookUuid, { bitrate: "16K" })
    await expectUsable("book_transcoded")
    await transcode(bookUuid, { suffix: "_opus" })
    await expectUsable("book_opus")
    await renameTranscodeOutputs(bookUuid, "_opus", "_small")
    await expectUsable("book_small")
  })

  it("stay with the current output when a repeat run fails", async () => {
    const source = await makeAudio("book.mp3")
    const bookUuid = await insertWithEmissions(
      "Emissions after failure",
      await hashAudioStream(source),
    )
    await transcode(bookUuid, {})

    const job = await transcode(bookUuid, { codec: "not-a-codec" })

    expect(job.status).toBe("ERROR")
    await expectUsable("book_transcoded")
  })

  it.each(["convert-alongside", "replace"] as const)(
    "does not reuse them with %s when the original was replaced",
    async (strategy) => {
      const source = await makeAudio("book.mp3")
      const bookUuid = await insertWithEmissions(
        `Replaced original ${strategy}`,
        await hashAudioStream(source),
      )
      await transcode(bookUuid, {})
      await makeAudio("book.mp3", 880)

      const job = await transcode(bookUuid, { strategy, bitrate: "16K" })

      expect(job.status).toBe("DONE")
      const { audioHash } = JSON.parse(
        await readFile(join(emissions, "book_transcoded.identity"), "utf-8"),
      ) as { audioHash: string }
      expect(audioHash).not.toBe(
        await hashAudioStream(join(dir, "book_transcoded.m4b")),
      )
    },
  )

  it("leaves emissions of another recording stale", async () => {
    await makeAudio("book.mp3")
    const bookUuid = await insertWithEmissions("Stale emissions", "SHA256=old")

    const job = await transcode(bookUuid, { strategy: "replace" })

    expect(job.status).toBe("DONE")
    expect((await identity())["audioHash"]).toBe("SHA256=old")
  })
})

describe("repeat in-place transcodes", () => {
  it("leaves a replaced file alone when the encoding is unchanged", async () => {
    await makeAudio("book.mp3")
    const bookUuid = await insertBook("Replace twice")
    await transcode(bookUuid, { strategy: "replace", bitrate: "16K" })
    const before = await readFile(join(dir, "book.m4b"))

    for (const bitrate of ["16K", "64K"]) {
      const job = await transcode(bookUuid, { strategy: "replace", bitrate })
      expect(job.status).toBe("DONE")
      expect((await readFile(join(dir, "book.m4b"))).equals(before)).toBe(true)
    }
  })

  it("regenerates from the backup when the bitrate goes up", async () => {
    await makeAudio("book.mp3")
    const bookUuid = await insertBook("Raise bitrate")
    const strategy = "backup-and-convert"
    await transcode(bookUuid, { strategy, bitrate: "16K" })
    const before = await hashAudioStream(join(dir, "book.m4b"))

    const job = await transcode(bookUuid, { strategy, bitrate: "64K" })

    expect(job.status).toBe("DONE")
    expect(await hashAudioStream(join(dir, "book.m4b"))).not.toBe(before)
    expect(await names()).toEqual([".book_backup.mp3", "book.m4b"])
  })

  it("can convert a replaced file alongside afterwards", async () => {
    await makeAudio("book.mp3")
    const bookUuid = await insertBook("Replace then alongside")
    await transcode(bookUuid, { strategy: "replace" })

    const job = await transcode(bookUuid, { codec: "libmp3lame" })

    expect(job.status).toBe("DONE")
    expect(await names()).toEqual(["book.m4b", "book_transcoded.mp3"])
  })
})

describe("the audiobook record after transcoding", () => {
  it.each(["replace", "convert-alongside"] as const)(
    "describes the new files with %s and keeps edited metadata",
    async (strategy) => {
      await makeAudio("01.mp3")
      await makeAudio("02.mp3", 880)
      const bookUuid = await insertBook(`Rescan ${strategy}`)

      const job = await transcode(bookUuid, { strategy })

      expect(job.status).toBe("DONE")
      const { fingerprint } = await fingerprintAudiobookDirectory(dir)
      const row = await ctx.db
        .selectFrom("audiobook")
        .select(["fingerprint", "manifest"])
        .where("bookUuid", "=", bookUuid)
        .executeTakeFirstOrThrow()
      expect(row.fingerprint).toBe(fingerprint)
      const manifest = JSON.stringify(row.manifest)
      expect(manifest).toContain(".m4b")
      expect(manifest).not.toContain("01.mp3")
      expect((await getBook(bookUuid))?.title).toBe(`Rescan ${strategy}`)
    },
  )
})

describe("saved positions after transcoding", () => {
  const userId = randomUUID()
  const timestamp = Date.parse("2026-01-01T00:00:00.000Z")

  async function saveAt(bookUuid: UUID, href: string) {
    seedUser(ctx, userId)
    await upsertPosition(
      userId,
      bookUuid,
      { href, type: "audio/mpeg", locations: { fragments: ["t=1.5"] } },
      timestamp,
    )
    await upsertProgression(userId, bookUuid, "audiobook", {
      audiobook: {
        modified: new Date(timestamp).toISOString(),
        progression: 0.75,
        device: { id: "https://example.com/device", name: "Phone" },
        title: "Part 2",
        references: [new UriReference(`${href}#t=1.5`)],
      },
    })
  }

  async function expectAt(bookUuid: UUID, href: string, type: string) {
    const position = await getPosition(userId, bookUuid)
    expect(position).toMatchObject({
      timestamp,
      locator: { href, type, locations: { fragments: ["t=1.5"] } },
    })
    const document = await getProgressionDocument(userId, bookUuid, "audiobook")
    expect(document?.references).toEqual([`${href}#t=1.5`])
    const history = await ctx.db
      .selectFrom("progressionHistory")
      .select("mediaRef")
      .execute()
    expect(history).toEqual([{ mediaRef: `${href}#t=1.5` }])
  }

  it.each(["replace", "backup-and-convert"] as const)(
    "follow the renamed track with %s",
    async (strategy) => {
      await makeAudio("part 1.mp3")
      await makeAudio("part 2.mp3", 880)
      const bookUuid = await insertBook(`Positions ${strategy}`)
      await saveAt(bookUuid, "part%202.mp3")

      const job = await transcode(bookUuid, { strategy })

      expect(job.status).toBe("DONE")
      await expectAt(bookUuid, "part%202.m4b", "audio/mp4")
    },
  )

  it("follow alongside outputs through suffix changes", async () => {
    await makeAudio("part 1.mp3")
    await makeAudio("part 2.mp3", 880)
    const bookUuid = await insertBook("Positions alongside")
    await saveAt(bookUuid, "part%202.mp3")

    await transcode(bookUuid, {})
    await expectAt(bookUuid, "part%202_transcoded.m4b", "audio/mp4")
    await transcode(bookUuid, { suffix: "_opus" })
    await expectAt(bookUuid, "part%202_opus.m4b", "audio/mp4")
    await renameTranscodeOutputs(bookUuid, "_opus", "_small")
    await expectAt(bookUuid, "part%202_small.m4b", "audio/mp4")
  })

  it("stay on the current output when a repeat alongside run fails", async () => {
    await makeAudio("part 1.mp3")
    await makeAudio("part 2.mp3", 880)
    const bookUuid = await insertBook("Positions after failure")
    await saveAt(bookUuid, "part%202.mp3")
    await transcode(bookUuid, {})

    const job = await transcode(bookUuid, { codec: "not-a-codec" })

    expect(job.status).toBe("ERROR")
    await expectAt(bookUuid, "part%202_transcoded.m4b", "audio/mp4")
  })

  it("leave another book and text positions alone", async () => {
    await makeAudio("part 1.mp3")
    const bookUuid = await insertBook("Positions untouched")
    const other = await createBook({ title: "Other book" })
    await saveAt(other.uuid, "part%201.mp3")
    await upsertPosition(
      userId,
      bookUuid,
      { href: "OEBPS/part%201.xhtml", type: "application/xhtml+xml" },
      timestamp,
    )

    await transcode(bookUuid, { strategy: "replace" })

    await expectAt(other.uuid, "part%201.mp3", "audio/mpeg")
    expect((await getPosition(userId, bookUuid))?.locator.href).toBe(
      "OEBPS/part%201.xhtml",
    )
  })
})

describe("moving a transcoded book", () => {
  it("keeps originals hidden and outputs recognized", async () => {
    await makeAudio("book.mp3")
    await writeFile(join(dir, "notes.txt"), "")
    const bookUuid = await insertBook("Moving book")
    await transcode(bookUuid, {})

    async function expectOneTrack() {
      const book = await getBook(bookUuid)
      const audioDir = book!.audiobook!.filepath
      expect(audioDir.startsWith(getInternalBookDirectory(book!))).toBe(true)
      expect(await getAudiobookTracks(audioDir)).toEqual([
        join(audioDir, "book_transcoded.m4b"),
      ])
      expect(await getIgnorePaths()).toContain(join(audioDir, "book.mp3"))
      return book!
    }

    await relocateToInternal((await getBook(bookUuid))!, "copy")
    await expectOneTrack()

    await updateBook(bookUuid, { title: "Moving book, renamed" })
    const renamed = await expectOneTrack()

    await changeBookAssetDir(renamed, "moving-book-elsewhere")
    const moved = await expectOneTrack()

    const job = await transcode(bookUuid, { bitrate: "16K" })
    expect(job.status).toBe("DONE")
    expect((await readdir(moved.audiobook!.filepath)).toSorted()).toEqual([
      "book.mp3",
      "book_transcoded.m4b",
    ])

    await rm(getInternalBookDirectory(moved), { recursive: true, force: true })
  })
})
