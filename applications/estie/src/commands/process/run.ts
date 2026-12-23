import { type InferValue } from "@optique/core"

import { processAudiobook } from "@storyteller/align/process"

import { type CommandContext } from "../../common/progress.ts"

import type { processCommand } from "./parse.ts"

export async function runProcess(
  parsed: InferValue<typeof processCommand>,
  context: CommandContext,
): Promise<void> {
  const { timing } = await processAudiobook(parsed.input, parsed.output, {
    encoding: { codec: parsed.codec, bitrate: parsed.bitrate },
    parallelism: parsed.parallelism,
    signal: context.signal,
    logger: context.logger,
    onProgress: (value) => {
      context.progress.updateProgressBar(value)
    },
  })

  if (parsed.time) {
    timing.print("Process audiobook")
  }
}
