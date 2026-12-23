import {
  choice,
  command,
  constant,
  float,
  integer,
  message,
  object,
  option,
  optional,
  withDefault,
} from "@optique/core"
import { string } from "@optique/core/valueparser"

import { CTC_DEVICES } from "@storyteller/ghost-story/constants"

export const serveCommand = command(
  "serve",
  object({
    action: constant("serve"),
    host: withDefault(
      option("--host", string(), {
        description: message`Host to bind to`,
      }),
      "0.0.0.0",
    ),
    port: withDefault(
      option("--port", "-p", float(), {
        description: message`Port to listen on`,
      }),
      8765,
    ),
    apiKey: optional(
      option("--api-key", string(), {
        description: message`The key clients must send, defaults to ESTIE_API_KEY or GHOST_STORY_API_KEY. Required.`,
      }),
    ),
    device: withDefault(
      option("--device", "-d", choice(CTC_DEVICES), {
        description: message`Device to run inference on`,
      }),
      "auto",
    ),
    modelDir: optional(
      option("--model-dir", string(), {
        description: message`Directory CTC models are installed to`,
      }),
    ),
    batchSize: optional(
      option("--batch-size", integer({ min: 1 }), {
        description: message`How many chunks go through the model at once. Defaults to 2 on a GPU and 1 on a CPU. Only really important if time per chunk is already very short, <1s.`,
      }),
    ),
    concurrency: optional(
      option("--concurrency", float(), {
        description: message`How many blocks of audio ffmpeg decodes at once`,
      }),
    ),
    ffmpeg: withDefault(
      option("--ffmpeg", string(), {
        description: message`Path to ffmpeg`,
      }),
      "ffmpeg",
    ),
    ffprobe: withDefault(
      option("--ffprobe", string(), {
        description: message`Path to ffprobe`,
      }),
      "ffprobe",
    ),
    cacheSize: withDefault(
      option("--cache-size", float({ min: Number.MIN_VALUE }), {
        description: message`Gigabytes of uploaded audio to keep for later jobs`,
      }),
      10,
    ),
  }),
  {
    description: message`Start a server that computes CTC emissions for other machines.`,
  },
)
