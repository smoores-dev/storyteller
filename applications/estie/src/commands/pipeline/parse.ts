import {
  constant,
  integer,
  merge,
  object,
  option,
  optional,
  withDefault,
} from "@optique/core"
import { path } from "@optique/run/valueparser"

import {
  autoUpgradeParser,
  granularityParser,
  languageParser,
  loggingParser,
  removeNcxParser,
} from "../../common/parse.ts"
import { alignParser } from "../align/parse.ts"
import { emitParser } from "../emit/parse.ts"
import { processParser } from "../process/parse.ts"

export const pipelineCommand = merge(
  object({
    action: constant("pipeline"),
    processedAudio: optional(
      option("--processed-audio", path({ type: "directory" })),
    ),
    markedup: optional(
      option("--markedup", path({ type: "file", extensions: [".epub"] })),
    ),
    parallelTranscodes: withDefault(
      option("--parallel-transcodes", integer()),
      1,
    ),
    output: option(
      "--output",
      path({ type: "file", extensions: [".epub", ".gnp"] }),
    ),
  }),
  processParser,
  merge(
    object({
      emissions: optional(option("--emissions", path({ type: "directory" }))),
    }),
    emitParser,
  ),
  autoUpgradeParser,
  removeNcxParser,
  granularityParser,
  languageParser,
  alignParser,
  loggingParser,
)
