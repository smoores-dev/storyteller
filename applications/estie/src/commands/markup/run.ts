import { randomUUID } from "node:crypto"
import { basename } from "node:path"

import { type InferValue } from "@optique/core"

import { markup, upgradeEpub } from "@storyteller/align"
import { scratchPath } from "@storyteller/fs"

import { type CommandContext } from "../../common/progress.ts"

import type { markupCommand } from "./parse.ts"

export async function runMarkup(
  parsed: InferValue<typeof markupCommand>,
  context: CommandContext,
): Promise<void> {
  let input = parsed.input
  if (parsed.autoupgrade) {
    context.logger.info("Upgrading EPUB 2 to EPUB 3")
    input = scratchPath(
      `estie-autoupgrade-${randomUUID()}`,
      basename(parsed.input),
    )
    await upgradeEpub(parsed.input, input, { removeNcx: parsed.removeNcx })
  }

  const timing = await markup(input, parsed.output, {
    ...(parsed.language ? { primaryLocale: parsed.language } : {}),
    granularity: parsed.granularity,
    logger: context.logger,
    onProgress: (value) => {
      context.progress.updateProgressBar(value)
    },
  })

  if (parsed.time) {
    timing.print("Mark up EPUB")
  }
}
