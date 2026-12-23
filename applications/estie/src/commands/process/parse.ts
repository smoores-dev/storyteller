import {
  argument,
  choice,
  command,
  constant,
  dependency,
  merge,
  message,
  object,
  option,
  optional,
  withDefault,
} from "@optique/core"
import { path } from "@optique/run/valueparser"

import { loggingParser, parallelismParser } from "../../common/parse.ts"

const codecParser = dependency(choice(["libopus", "libmp3lame", "aac", "copy"]))

const bitrateParser = codecParser.derive({
  mode: "sync",
  metavar: "BITRATE",
  factory: (codec) => {
    switch (codec) {
      case "libopus": {
        return choice(["16K", "32K", "64K", "96K"])
      }
      case "libmp3lame": {
        return choice(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"])
      }
      default:
        return choice([])
    }
  },
  defaultValue: () => "copy",
})

export const processParser = object("Audio processing", {
  codec: withDefault(
    option("--codec", codecParser, {
      description: message`The audio codec to transcode to. If unspecified, will copy audio data without transcoding.`,
    }),
    "copy",
  ),
  bitrate: optional(
    option("--bitrate", bitrateParser, {
      description: message`The audio bitrate to transcode to`,
    }),
  ),
})

export const processCommand = command(
  "process",
  merge(
    object({
      action: constant("process"),
      input: argument(
        path({ type: "directory", mustExist: true, metavar: "INPUT" }),
      ),
      output: argument(path({ metavar: "OUTPUT", type: "directory" })),
    }),
    parallelismParser,
    processParser,
    loggingParser,
  ),
  {
    brief: message`Transcode audiobook files.

`,
    description: message`Takes a directory of audiobook files (treated as a singular audiobook) and transcodes
each file to the --codec and --bitrate arguments, writing the results to the output directory
under the same names. Tags, chapters, and cover art are preserved.

Use --codec copy to remux without re-encoding. When the output codec is MP3, variable-bitrate
MP3 sources are converted to constant bitrate. A directory holding a single file is split into
chunks that transcode in parallel when --parallel is above 1.

Zip archives are not supported: extract them before running this command.

`,
  },
)
