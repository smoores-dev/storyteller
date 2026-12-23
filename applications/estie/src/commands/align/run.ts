import { randomUUID } from "node:crypto"
import { basename } from "node:path"

import { type InferValue } from "@optique/core"

import { ctcAlign, upgradeEpub } from "@storyteller/align"
import { scratchPath } from "@storyteller/fs"

import { type CommandContext } from "../../common/progress.ts"

import type { alignCommand } from "./parse.ts"

export async function runAlign(
  parsed: InferValue<typeof alignCommand>,
  context: CommandContext,
): Promise<void> {
  let input = parsed.epub
  if (parsed.autoupgrade) {
    context.logger.info("Upgrading EPUB 2 to EPUB 3")
    input = scratchPath(
      `estie-autoupgrade-${randomUUID()}`,
      basename(parsed.epub),
    )
    await upgradeEpub(parsed.epub, input, { removeNcx: parsed.removeNcx })
  }

  const timing = await ctcAlign(
    input,
    parsed.output,
    parsed.emissions,
    parsed.audiobook,
    {
      granularity: parsed.granularity,
      textRef: parsed.textRef,
      outFormat: parsed.outFormat,
      primaryLocale: parsed.language,
      reportsPath: parsed.reports,
      logger: context.logger,
      onProgress: (value) => {
        context.progress.updateProgressBar(value)
      },
      gapSeconds: parsed.gapSeconds,
      audioChapterSeconds: parsed.audioChapterSeconds,
      dropUnread: parsed.dropUnread,
    },
  )

  if (parsed.time) {
    timing.print("Align EPUB and audiobook")
  }
}
