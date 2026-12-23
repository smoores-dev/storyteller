import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { run } from "@optique/run"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { parser, runOptions } from "../src/main.ts"

let root: string
let inputDir: string
let inputEpub: string
let emissionsDir: string
let outputDir: string
let outputEpub: string

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "estie-parser-"))
  inputDir = join(root, "input")
  inputEpub = join(root, "input.epub")
  emissionsDir = join(root, "emissions")
  outputDir = join(root, "output")
  outputEpub = join(root, "output.epub")
  await mkdir(inputDir)
  await mkdir(emissionsDir)
  await writeFile(inputEpub, "")
})

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
})

function parse(args: readonly string[]) {
  return run(parser, {
    ...runOptions,
    args,
    colors: false,
    stdout: () => {},
    stderr: () => {},
    onExit: (code) => {
      throw new Error(`Unexpected exit ${code}`)
    },
  })
}

describe("command parsers", () => {
  it("parses process arguments and defaults", () => {
    expect(parse(["process", inputDir, outputDir])).toMatchObject({
      action: "process",
      parallelism: 1,
      codec: "copy",
      logLevel: "silent",
    })
    expect(
      parse([
        "process",
        inputDir,
        outputDir,
        "--parallel",
        "3",
        "--codec",
        "libopus",
        "--bitrate",
        "64K",
        "--log-level",
        "info",
      ]),
    ).toMatchObject({
      action: "process",
      parallelism: 3,
      codec: "libopus",
      bitrate: "64K",
      logLevel: "info",
    })
  })

  it("parses emit arguments and defaults", () => {
    expect(parse(["emit", inputDir, outputDir])).toMatchObject({
      action: "emit",
      device: "auto",
      model: "mms",
      logLevel: "silent",
    })
    const parsed = parse([
      "emit",
      inputDir,
      outputDir,
      "--engine",
      "ctc-server",
      "--device",
      "cpu",
      "--model",
      "quartznet15x5",
      "--language",
      "en",
      "--dtype",
      "fp32",
      "--batch-size",
      "3",
      "--concurrency",
      "2",
      "--server-url",
      "https://example.com",
      "--server-api-key",
      "secret",
    ])
    expect(parsed).toMatchObject({
      action: "emit",
      engine: "ctc-server",
      device: "cpu",
      model: "quartznet15x5",
      dtype: "fp32",
      batchSize: 3,
      concurrency: 2,
      serverApiKey: "secret",
    })
    if (parsed.action !== "emit") throw new Error("Expected emit")
    expect(parsed.serverUrl?.includes("example.com")).toBe(true)
  })

  it("parses markup arguments", () => {
    expect(
      parse([
        "markup",
        inputEpub,
        outputEpub,
        "--granularity",
        "word",
        "--language",
        "en",
        "--autoupgrade",
        "--remove-ncx",
      ]),
    ).toMatchObject({
      action: "markup",
      granularity: "word",
      autoupgrade: true,
      removeNcx: true,
    })
  })

  it("parses align arguments and defaults", () => {
    const required = [
      "align",
      "--audiobook",
      inputDir,
      "--epub",
      inputEpub,
      "--emissions",
      emissionsDir,
      "--output",
      outputEpub,
    ]
    expect(parse(required)).toMatchObject({
      action: "align",
      textRef: "id-fragment",
      outFormat: "epub",
      granularity: "sentence",
      dropUnread: false,
    })
    expect(
      parse([
        ...required,
        "--text-ref",
        "text-fragment",
        "--out-format",
        "gnp",
        "--gap-seconds",
        "2.5",
        "--audio-chapter-seconds",
        "10",
        "--drop-unread",
        "--autoupgrade",
        "--remove-ncx",
        "--granularity",
        "word",
      ]),
    ).toMatchObject({
      action: "align",
      textRef: "text-fragment",
      outFormat: "gnp",
      gapSeconds: 2.5,
      audioChapterSeconds: 10,
      dropUnread: true,
      autoupgrade: true,
      removeNcx: true,
      granularity: "word",
    })
  })

  it("parses snapshot arguments", () => {
    expect(
      parse([
        "snapshot",
        "--epub",
        inputEpub,
        "--emissions",
        emissionsDir,
        join(root, "snapshot.txt"),
      ]),
    ).toMatchObject({ action: "snapshot" })
  })

  it("parses upgrade-epub arguments", () => {
    expect(
      parse(["upgrade-epub", inputEpub, outputEpub, "--remove-ncx"]),
    ).toMatchObject({ action: "upgrade-epub", removeNcx: true })
  })

  it("parses bare pipeline flags and defaults", () => {
    const required = [
      "--audiobook",
      inputDir,
      "--epub",
      inputEpub,
      "--output",
      outputEpub,
    ]
    expect(parse(required)).toMatchObject({
      action: "pipeline",
      parallelTranscodes: 1,
      codec: "copy",
      granularity: "sentence",
      textRef: "id-fragment",
      outFormat: "epub",
      dropUnread: false,
      logLevel: "silent",
    })
    expect(
      parse([
        ...required,
        "--processed-audio",
        join(root, "processed"),
        "--markedup",
        join(root, "markedup.epub"),
        "--emissions",
        emissionsDir,
        "--parallel-transcodes",
        "4",
        "--codec",
        "libopus",
        "--bitrate",
        "64K",
        "--granularity",
        "word",
        "--language",
        "en",
        "--text-ref",
        "text-fragment",
        "--out-format",
        "gnp",
        "--gap-seconds",
        "3",
        "--audio-chapter-seconds",
        "12",
        "--drop-unread",
        "--autoupgrade",
        "--remove-ncx",
        "--no-progress",
        "--log-level",
        "info",
      ]),
    ).toMatchObject({
      action: "pipeline",
      parallelTranscodes: 4,
      codec: "libopus",
      bitrate: "64K",
      granularity: "word",
      textRef: "text-fragment",
      outFormat: "gnp",
      gapSeconds: 3,
      audioChapterSeconds: 12,
      dropUnread: true,
      autoupgrade: true,
      removeNcx: true,
      noProgress: true,
      logLevel: "info",
    })
  })
})
