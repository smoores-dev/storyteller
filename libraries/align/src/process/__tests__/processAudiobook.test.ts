import assert from "node:assert"
import { randomBytes, randomUUID } from "node:crypto"
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { getTrackMetadata, writeTrackMetadata } from "@storyteller/audiobooks"
import { MediaType } from "@storyteller/media-types"

import {
  cutFile,
  getTrackDuration,
  hashAudioStream,
  isVbrMp3,
  transcode,
} from "../../common/ffmpeg.ts"
import { createLogger } from "../../common/logging.ts"
import { type AudioEncoding } from "../AudioEncoding.ts"
import { processAudiobook, transcodeOutputPath } from "../processAudiobook.ts"

const fixtures = join("src", "__fixtures__")
const m4b = join(fixtures, "mpeg4", "MobyDickOrTheWhalePart1_librivox.m4b")
const melville = join(fixtures, "mp3", "mobydick_001_002_melville.mp3")
const cover = join(
  "..",
  "audiobooks",
  "src",
  "__fixtures__",
  "sleepy_hollow.jpg",
)
const sleepyHollow = join(fixtures, "mp3", "sleepy_hollow_irving_vbr.mp3")

function createTestLogger() {
  return createLogger(process.env["CI"] ? "silent" : "info")
}

async function makeDir(name: string) {
  const dir = join(fixtures, "__output__", name, randomUUID())
  await mkdir(dir, { recursive: true })
  return dir
}

async function cleanup(dir: string) {
  await rm(dir, { recursive: true, force: true })
}

async function audioFilepaths(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true })
  return entries
    .filter((entry) => MediaType.fromPath(entry)?.kind === "audio")
    .toSorted((a, b) => a.localeCompare(b, undefined, { numeric: true }))
}

async function makeChapteredAudiobook(name: string) {
  const dir = await makeDir(name)
  const segment = join(dir, "segment.m4b")
  await cutFile(m4b, segment, 0, 360)
  const info = await getTrackMetadata(segment)
  await writeTrackMetadata(segment, {
    ...info,
    chapters: [
      { id: 0, startTime: 0, endTime: 120, title: "First" },
      { id: 1, startTime: 120, endTime: 360, title: "Second" },
    ],
  })
  return dir
}

const OPUS_64K: AudioEncoding = { codec: "libopus", bitrate: "64K" }

async function makeOpusSourceFile(dir: string, relativePath: string) {
  const aac = join(dir, "aac-segment.m4b")
  await cutFile(m4b, aac, 0, 120)
  const filepath = join(dir, relativePath)
  await transcode(aac, filepath, OPUS_64K, undefined, createTestLogger())
  await rm(aac)
  return filepath
}

describe("processAudiobook", () => {
  it("does not split a long single file", async () => {
    const out = await makeDir("no-split-output")
    try {
      const result = await processAudiobook(join(fixtures, "mpeg4"), out, {
        logger: createTestLogger(),
      })
      assert.deepStrictEqual(result.files, [
        {
          relativePath: "MobyDickOrTheWhalePart1_librivox.m4b",
          source: m4b,
          outcome: "copied",
        },
      ])
      assert.deepStrictEqual(await audioFilepaths(out), [
        join("MobyDickOrTheWhalePart1_librivox.m4b"),
      ])
    } finally {
      await cleanup(out)
    }
  })

  it("transcodes a single file to .m4b for mp4-family targets", async () => {
    const input = await makeDir("opus-input")
    const out = await makeDir("opus-output")
    try {
      await copyFile(melville, join(input, "mobydick.mp3"))
      const result = await processAudiobook(input, out, {
        encoding: { codec: "libopus" },
        logger: createTestLogger(),
      })
      assert.strictEqual(result.files[0]?.outcome, "transcoded")
      assert.deepStrictEqual(await audioFilepaths(out), [join("mobydick.m4b")])
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("preserves chapters for mp4-family targets", async () => {
    const input = await makeChapteredAudiobook("chaptered-mp4-input")
    const out = await makeDir("chaptered-mp4-output")
    try {
      await processAudiobook(input, out, {
        encoding: { codec: "libopus" },
        logger: createTestLogger(),
      })

      const [output] = await audioFilepaths(out)
      assert.strictEqual(output, join("segment.m4b"))

      const info = await getTrackMetadata(join(out, output))
      assert.deepStrictEqual(
        info.chapters.map((chapter) => chapter.title),
        ["First", "Second"],
      )
      assert.ok(
        Math.abs((info.chapters[1]?.startTime ?? 0) - 120) < 0.5,
        `second chapter starts at ${info.chapters[1]?.startTime}`,
      )
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("preserves chapters for mp3 targets", async () => {
    const input = await makeChapteredAudiobook("chaptered-mp3-input")
    const out = await makeDir("chaptered-mp3-output")
    try {
      await processAudiobook(input, out, {
        encoding: { codec: "libmp3lame" },
        logger: createTestLogger(),
      })

      const [output] = await audioFilepaths(out)
      assert.strictEqual(output, join("segment.mp3"))

      const info = await getTrackMetadata(join(out, output))
      assert.deepStrictEqual(
        info.chapters.map((chapter) => chapter.title),
        ["First", "Second"],
      )
      assert.ok(
        Math.abs((info.chapters[0]?.endTime ?? 0) - 120) < 0.1,
        `first chapter ends at ${info.chapters[0]?.endTime}`,
      )
      assert.ok(
        Math.abs((info.chapters[1]?.endTime ?? 0) - 360) < 0.5,
        `second chapter ends at ${info.chapters[1]?.endTime}`,
      )
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("converts VBR MP3 to CBR", async () => {
    const input = await makeDir("vbr-input")
    const out = await makeDir("vbr-output")
    try {
      await copyFile(sleepyHollow, join(input, "sleepy_hollow.mp3"))
      assert.ok(await isVbrMp3(join(input, "sleepy_hollow.mp3")))

      const result = await processAudiobook(input, out, {
        logger: createTestLogger(),
      })
      assert.strictEqual(result.files[0]?.outcome, "transcoded")

      const [output] = await audioFilepaths(out)
      assert.strictEqual(output, join("sleepy_hollow.mp3"))
      assert.strictEqual(await isVbrMp3(join(out, output)), false)
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("fails on archives", async () => {
    const input = await makeDir("zip-input")
    const out = await makeDir("zip-output")
    try {
      await writeFile(join(input, "moby-dick-1-7-audio.zip"), "")
      await assert.rejects(
        () => processAudiobook(input, out, { logger: createTestLogger() }),
        /Extract the archive/,
      )
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("preserves directory structure for duplicate basenames", async () => {
    const input = await makeDir("nested-input")
    const out = await makeDir("nested-output")
    try {
      await mkdir(join(input, "CD1"), { recursive: true })
      await mkdir(join(input, "CD2"), { recursive: true })
      await copyFile(sleepyHollow, join(input, "CD1", "track.mp3"))
      await copyFile(sleepyHollow, join(input, "CD2", "track.mp3"))

      await processAudiobook(input, out, {
        parallelism: 2,
        logger: createTestLogger(),
      })

      assert.deepStrictEqual(await audioFilepaths(out), [
        join("CD1", "track.mp3"),
        join("CD2", "track.mp3"),
      ])
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("chunk-splits a single file when parallelism is above 1", async () => {
    const input = await makeDir("chunked-input")
    const out = await makeDir("chunked-output")
    try {
      await copyFile(melville, join(input, "mobydick.mp3"))
      const sourceDuration = await getTrackDuration(melville)

      const result = await processAudiobook(input, out, {
        encoding: { codec: "libopus" },
        parallelism: 3,
        logger: createTestLogger(),
      })
      assert.strictEqual(result.files[0]?.outcome, "transcoded")

      const [output] = await audioFilepaths(out)
      assert.strictEqual(output, join("mobydick.m4b"))

      const outputDuration = await getTrackDuration(join(out, output))
      assert.ok(
        Math.abs(outputDuration - sourceDuration) <= sourceDuration * 0.005,
        `output runs ${outputDuration}s, source runs ${sourceDuration}s`,
      )
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it.each(["libopus", "libmp3lame"])(
    "keeps tags and chapters when chunk-splitting to %s",
    async (codec) => {
      const input = await makeChapteredAudiobook("chunked-tags-input")
      const out = await makeDir("chunked-tags-output")
      try {
        const source = join(input, "segment.m4b")
        const sourceInfo = await getTrackMetadata(source)
        await writeTrackMetadata(source, {
          ...sourceInfo,
          tags: {
            ...sourceInfo.tags,
            title: "Moby Dick",
            artist: "Herman Melville",
            album: "The Whale",
            composer: "Stewart Wills",
          },
        })

        await processAudiobook(input, out, {
          encoding: { codec },
          parallelism: 3,
          logger: createTestLogger(),
        })

        const [output] = await audioFilepaths(out)
        const info = await getTrackMetadata(join(out, output!))
        expect(info.tags).toMatchObject({
          title: "Moby Dick",
          artist: "Herman Melville",
          album: "The Whale",
          composer: "Stewart Wills",
        })
        expect(info.chapters.map((chapter) => chapter.title)).toEqual([
          "First",
          "Second",
        ])
      } finally {
        await cleanup(input)
        await cleanup(out)
      }
    },
  )

  it("chunk-splits an opus m4b when parallelism is above 1", async () => {
    const input = await makeDir("chunked-opus-input")
    const out = await makeDir("chunked-opus-output")
    try {
      const source = await makeOpusSourceFile(input, "segment.m4b")
      const sourceDuration = await getTrackDuration(source)

      const result = await processAudiobook(input, out, {
        encoding: { codec: "libopus", bitrate: "32K" },
        parallelism: 3,
        logger: createTestLogger(),
      })

      assert.strictEqual(result.files[0]?.outcome, "transcoded")

      const [output] = await audioFilepaths(out)
      assert.strictEqual(output, join("segment.m4b"))

      const outputDuration = await getTrackDuration(join(out, output))
      assert.ok(
        Math.abs(outputDuration - sourceDuration) <=
          Math.max(0.5, sourceDuration * 0.005),
        `output runs ${outputDuration}s, source runs ${sourceDuration}s`,
      )
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })
})

describe("transcodeOutputPath suffix", () => {
  it("inserts the suffix before the target extension", () => {
    assert.strictEqual(
      transcodeOutputPath("track.mp3", { codec: "libmp3lame" }, "_transcoded"),
      "track_transcoded.mp3",
    )
    assert.strictEqual(
      transcodeOutputPath("track.mp3", { codec: "libopus" }, "_transcoded"),
      "track_transcoded.m4b",
    )
  })

  it("keeps the directory structure", () => {
    assert.strictEqual(
      transcodeOutputPath(
        join("CD1", "track.mp3"),
        { codec: "libmp3lame" },
        "_transcoded",
      ),
      join("CD1", "track_transcoded.mp3"),
    )
  })

  it("is unchanged without a suffix", () => {
    assert.strictEqual(
      transcodeOutputPath("track.mp3", {
        codec: "libopus",
      }),
      "track.m4b",
    )
    assert.strictEqual(transcodeOutputPath("track.mp3", null), "track.mp3")
  })
})

describe("processAudiobook in-folder output", () => {
  it("transcodes mp3 to mp3 without overwriting the source", async () => {
    const dir = await makeDir("in-folder-mp3")
    try {
      const source = join(dir, "track.mp3")
      await copyFile(melville, source)
      const sourceBytes = await readFile(source)

      await processAudiobook(dir, dir, {
        encoding: { codec: "libmp3lame" },
        outputSuffix: "_transcoded",
        logger: createTestLogger(),
      })

      assert.deepStrictEqual(await audioFilepaths(dir), [
        join("track_transcoded.mp3"),
        join("track.mp3"),
      ])
      assert.ok(
        (await readFile(source)).equals(sourceBytes),
        "the source file must be untouched",
      )
      assert.ok(
        (await readFile(join(dir, "track_transcoded.mp3"))).equals(sourceBytes),
        "the copied output must be byte-identical to the source",
      )
    } finally {
      await cleanup(dir)
    }
  })

  it("names mp4-family outputs with the suffix", async () => {
    const dir = await makeDir("in-folder-opus")
    try {
      const source = join(dir, "track.mp3")
      await copyFile(melville, source)
      const sourceBytes = await readFile(source)

      await processAudiobook(dir, dir, {
        encoding: { codec: "libopus" },
        outputSuffix: "_transcoded",
        logger: createTestLogger(),
      })

      assert.deepStrictEqual(await audioFilepaths(dir), [
        join("track_transcoded.m4b"),
        join("track.mp3"),
      ])
      assert.ok(
        (await readFile(source)).equals(sourceBytes),
        "the source file must be untouched",
      )
    } finally {
      await cleanup(dir)
    }
  })
})

describe("processAudiobook outcomes", () => {
  it("copies files already in the target encoding", async () => {
    const input = await makeDir("copied-input")
    const out = await makeDir("copied-output")
    try {
      const source = join(input, "mobydick.mp3")
      await cutFile(melville, source, 0, 120)

      const result = await processAudiobook(input, out, {
        encoding: { codec: "libmp3lame" },
        logger: createTestLogger(),
      })

      assert.deepStrictEqual(result.files, [
        {
          relativePath: "mobydick.mp3",
          source: join(input, "mobydick.mp3"),
          outcome: "copied",
        },
      ])
      const [output] = await audioFilepaths(out)
      assert.strictEqual(output, join("mobydick.mp3"))
      assert.ok(
        (await readFile(join(out, output))).equals(await readFile(source)),
        "a copied output must be byte-identical to the source",
      )
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("copies opus sources at the target bitrate tier", async () => {
    const input = await makeDir("opus-tier-input")
    const out = await makeDir("opus-tier-output")
    try {
      const source = await makeOpusSourceFile(input, "segment.m4b")

      const result = await processAudiobook(input, out, {
        encoding: OPUS_64K,
        logger: createTestLogger(),
      })

      assert.deepStrictEqual(result.files, [
        {
          relativePath: "segment.m4b",
          source: join(input, "segment.m4b"),
          outcome: "copied",
        },
      ])
      assert.ok(
        (await readFile(join(out, "segment.m4b"))).equals(
          await readFile(source),
        ),
      )
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("copies opus sources below the target bitrate, even with large art", async () => {
    const input = await makeDir("opus-cover-input")
    const out = await makeDir("opus-cover-output")
    try {
      const source = await makeOpusSourceFile(input, "segment.m4b")
      await writeTrackMetadata(source, await getTrackMetadata(source), {
        data: Buffer.concat([await readFile(cover), randomBytes(3_000_000)]),
        mimeType: "image/jpeg",
        kind: "coverFront",
        description: "",
      })

      for (const bitrate of ["64K", "96K"]) {
        const result = await processAudiobook(input, out, {
          encoding: { codec: "libopus", bitrate },
          logger: createTestLogger(),
        })
        expect(result.files[0]?.outcome).toBe("copied")
      }
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("trusts a recorded encoding over the probed bitrate", async () => {
    const input = await makeDir("recorded-input")
    const out = await makeDir("recorded-output")
    try {
      await makeOpusSourceFile(input, "segment.m4b")
      const encoding = { codec: "libopus", bitrate: "32K" }

      const result = await processAudiobook(input, out, {
        encoding,
        recordedOutput: () => Promise.resolve({ encoding, source: null }),
        logger: createTestLogger(),
      })

      expect(result.files[0]?.outcome).toBe("copied")
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("does not copy opus sources above the target bitrate", async () => {
    const input = await makeDir("opus-wrong-tier-input")
    const out = await makeDir("opus-wrong-tier-output")
    try {
      await makeOpusSourceFile(input, "segment.m4b")

      const result = await processAudiobook(input, out, {
        encoding: { codec: "libopus", bitrate: "32K" },
        logger: createTestLogger(),
      })

      assert.strictEqual(result.files[0]?.outcome, "transcoded")
      assert.deepStrictEqual(await audioFilepaths(out), [join("segment.m4b")])
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("ignores a leftover bitrate when the target codec is aac", async () => {
    const input = await makeDir("aac-bitrate-input")
    const out = await makeDir("aac-bitrate-output")
    try {
      await cutFile(m4b, join(input, "segment.m4b"), 0, 60)

      const result = await processAudiobook(input, out, {
        encoding: { codec: "aac", bitrate: "32K" },
        logger: createTestLogger(),
      })

      expect(result.files).toEqual([
        {
          relativePath: "segment.m4b",
          source: join(input, "segment.m4b"),
          outcome: "copied",
        },
      ])
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("reads from the recorded source only for files that need transcoding", async () => {
    const input = await makeDir("resolve-input")
    const sources = await makeDir("resolve-sources")
    const out = await makeDir("resolve-output")
    try {
      await cutFile(m4b, join(input, "a.m4b"), 0, 60)
      await makeOpusSourceFile(input, "b.m4b")
      const source = await makeOpusSourceFile(sources, "original.m4b")

      const result = await processAudiobook(input, out, {
        encoding: OPUS_64K,
        recordedOutput: (relativePath) =>
          Promise.resolve({
            encoding: relativePath === "a.m4b" ? { codec: "aac" } : OPUS_64K,
            source,
          }),
        logger: createTestLogger(),
      })

      expect(result.files).toEqual([
        { relativePath: "a.m4b", source: source, outcome: "transcoded" },
        {
          relativePath: "b.m4b",
          source: join(input, "b.m4b"),
          outcome: "copied",
        },
      ])
      expect(await hashAudioStream(join(out, "a.m4b"))).toBe(
        await hashAudioStream(source),
      )
    } finally {
      await cleanup(input)
      await cleanup(sources)
      await cleanup(out)
    }
  })

  it("skips excluded paths", async () => {
    const input = await makeDir("exclude-input")
    const out = await makeDir("exclude-output")
    try {
      await mkdir(join(input, "CD1"), { recursive: true })
      await mkdir(join(input, "CD2"), { recursive: true })
      await copyFile(sleepyHollow, join(input, "CD1", "track.mp3"))
      await copyFile(sleepyHollow, join(input, "CD2", "track.mp3"))

      const result = await processAudiobook(input, out, {
        excludePaths: [join(input, "CD1")],
        logger: createTestLogger(),
      })

      assert.deepStrictEqual(
        result.files.map((file) => file.relativePath),
        [join("CD2", "track.mp3")],
      )
      assert.deepStrictEqual(await audioFilepaths(out), [
        join("CD2", "track.mp3"),
      ])
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })

  it("omits copied outputs when skipCopiedOutputs is set", async () => {
    const input = await makeDir("skip-copied-input")
    const out = await makeDir("skip-copied-output")
    try {
      const source = join(input, "mobydick.mp3")
      await cutFile(melville, source, 0, 120)
      await makeOpusSourceFile(input, "segment.m4b")

      const result = await processAudiobook(input, out, {
        encoding: { codec: "libmp3lame" },
        skipCopiedOutputs: true,
        logger: createTestLogger(),
      })

      assert.deepStrictEqual(result.files, [
        {
          relativePath: "mobydick.mp3",
          source: join(input, "mobydick.mp3"),
          outcome: "copied",
        },
        {
          relativePath: "segment.m4b",
          source: join(input, "segment.m4b"),
          outcome: "transcoded",
        },
      ])
      assert.deepStrictEqual(await audioFilepaths(out), [join("segment.mp3")])
    } finally {
      await cleanup(input)
      await cleanup(out)
    }
  })
})

describe("processAudiobook re-runs", () => {
  it("makes re-runs no-ops", async () => {
    const input = await makeDir("rerun-input")
    const out = await makeDir("rerun-output")
    const second = await makeDir("rerun-output-2")
    try {
      await cutFile(m4b, join(input, "segment.m4b"), 0, 120)

      const first = await processAudiobook(input, out, {
        encoding: OPUS_64K,
        logger: createTestLogger(),
      })
      assert.strictEqual(first.files[0]?.outcome, "transcoded")

      const transcoded = await readFile(join(out, "segment.m4b"))

      const rerun = await processAudiobook(out, second, {
        encoding: OPUS_64K,
        logger: createTestLogger(),
      })
      assert.deepStrictEqual(rerun.files, [
        {
          relativePath: "segment.m4b",
          source: join(out, "segment.m4b"),
          outcome: "copied",
        },
      ])
      assert.ok(
        (await readFile(join(second, "segment.m4b"))).equals(transcoded),
        "the re-run output must be byte-identical",
      )
    } finally {
      await cleanup(input)
      await cleanup(out)
      await cleanup(second)
    }
  })
})

describe("hashAudioStream", () => {
  it.each(["track.mp3", "track.m4b"])(
    "is unaffected by tag edits to %s",
    async (name) => {
      const dir = await makeDir("hash-tags")
      try {
        const filepath = join(dir, name)
        await cutFile(name.endsWith(".mp3") ? melville : m4b, filepath, 0, 30)
        const before = await hashAudioStream(filepath)
        const bytesBefore = await readFile(filepath)

        const info = await getTrackMetadata(filepath)
        await writeTrackMetadata(filepath, {
          ...info,
          tags: { ...info.tags, title: "A different title" },
        })

        expect((await readFile(filepath)).equals(bytesBefore)).toBe(false)
        expect(await hashAudioStream(filepath)).toBe(before)
      } finally {
        await cleanup(dir)
      }
    },
  )

  it("differs between recordings", async () => {
    expect(await hashAudioStream(melville)).not.toBe(
      await hashAudioStream(sleepyHollow),
    )
  })
})
