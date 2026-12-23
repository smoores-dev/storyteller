import { type InferValue } from "@optique/core"

import { emit } from "@storyteller/align"

import { type CommandContext } from "../../common/progress.ts"

import type { emitCommand } from "./parse.ts"

export async function runEmit(
  parsed: InferValue<typeof emitCommand>,
  context: CommandContext,
): Promise<void> {
  await emit(parsed.input, parsed.output, {
    ...parsed,
    onProgress: (value) => {
      context.progress.updateProgressBar(value)
    },
    logger: context.logger,
  })
}
