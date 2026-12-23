import { run } from "@optique/run"
import { describe, expect, it } from "vitest"

import { parser, runOptions } from "../src/main.ts"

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

describe("server and model command parsers", () => {
  it("parses serve defaults and flags", () => {
    expect(parse(["serve"])).toMatchObject({
      action: "serve",
      host: "0.0.0.0",
      port: 8765,
      device: "auto",
      ffmpeg: "ffmpeg",
      ffprobe: "ffprobe",
      cacheSize: 10,
    })
    expect(
      parse([
        "serve",
        "--host",
        "127.0.0.1",
        "-p",
        "9000",
        "--api-key",
        "secret",
        "-d",
        "cpu",
        "--model-dir",
        "/tmp/models",
        "--batch-size",
        "2",
        "--concurrency",
        "3",
        "--ffmpeg",
        "/ffmpeg",
        "--ffprobe",
        "/ffprobe",
        "--cache-size",
        "2.5",
      ]),
    ).toMatchObject({
      action: "serve",
      host: "127.0.0.1",
      port: 9000,
      apiKey: "secret",
      device: "cpu",
      modelDir: "/tmp/models",
      batchSize: 2,
      concurrency: 3,
      ffmpeg: "/ffmpeg",
      ffprobe: "/ffprobe",
      cacheSize: 2.5,
    })
  })

  it("parses models list and install defaults", () => {
    expect(parse(["models", "list"])).toMatchObject({
      action: "models",
      operation: "list",
    })
    expect(parse(["models", "install"])).toMatchObject({
      action: "models",
      operation: "install",
      device: "auto",
      force: false,
    })
  })

  it("parses models install flags", () => {
    expect(
      parse([
        "models",
        "install",
        "quartznet15x5",
        "--language",
        "en",
        "-d",
        "cpu",
        "-f",
      ]),
    ).toMatchObject({
      action: "models",
      operation: "install",
      family: "quartznet15x5",
      language: "en",
      device: "cpu",
      force: true,
    })
  })
})
