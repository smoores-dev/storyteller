import {
  argument,
  command,
  constant,
  merge,
  message,
  object,
  option,
} from "@optique/core"
import { path } from "@optique/run"

import { loggingParser } from "../../common/parse.ts"

export const snapshotParser = merge(
  object("Snapshot", {
    epub: option(
      "--epub",
      path({ mustExist: true, type: "file", extensions: [".epub"] }),
      {
        description: message`Path to an EPUB file to snapshot. This EPUB must have Media Overlays and audio files corresponding to the emissions files passed to --emissions.`,
      },
    ),
    output: argument(path({ type: "file", metavar: "OUTPUT_PATH" }), {
      description: message`Path to save the snapshot.`,
    }),
    emissions: option(
      "--emissions",
      path({ mustExist: true, type: "directory" }),
    ),
  }),
)

export const snapshotCommand = command(
  "snapshot",
  merge(
    object({
      action: constant("snapshot"),
    }),
    snapshotParser,
    loggingParser,
  ),
  {
    description: message`Print a human-readable snapshot of the EPUB’s alignment to a text file.`,
  },
)
