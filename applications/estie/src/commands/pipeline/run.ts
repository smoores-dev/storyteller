import { randomUUID } from "node:crypto"
import { rmSync } from "node:fs"
import { basename } from "node:path"

import { type InferValue } from "@optique/core"

import { ctcAlign, emit, markup, upgradeEpub } from "@storyteller/align"
import { processAudiobook } from "@storyteller/align/process"
import { Epub } from "@storyteller/epub"
import { scratchPath } from "@storyteller/fs"

import { type CommandContext } from "../../common/progress.ts"

import type { pipelineCommand } from "./parse.ts"

export async function runPipeline(
  parsed: InferValue<typeof pipelineCommand>,
  context: CommandContext,
): Promise<void> {
  const { logger, progress, signal, stack } = context
  let input = parsed.epub
  if (parsed.autoupgrade) {
    logger.info("Upgrading EPUB 2 to EPUB 3")
    input = scratchPath(
      `estie-autoupgrade-${randomUUID()}`,
      basename(parsed.epub),
    )
    await upgradeEpub(parsed.epub, input, { removeNcx: parsed.removeNcx })
  }

  using epub = await Epub.from(input)

  const primaryLocale =
    parsed.language ?? (await epub.getLanguage()) ?? new Intl.Locale("en-US")

  epub.discardAndClose()

  const skipProcessing = parsed.codec === "copy"
  const processedAudio = skipProcessing
    ? parsed.audiobook
    : (parsed.processedAudio ?? scratchPath(`estie-processed-${randomUUID()}`))

  if (!skipProcessing) {
    if (!parsed.processedAudio) {
      stack.defer(() => {
        rmSync(processedAudio, { recursive: true, force: true })
      })
    }

    const { timing: processTiming } = await processAudiobook(
      parsed.audiobook,
      processedAudio,
      {
        encoding: {
          codec: parsed.codec,
          bitrate: parsed.bitrate,
        },
        parallelism: parsed.parallelTranscodes,
        signal,
        onProgress: (value) => {
          progress.updateProgressBar(value)
        },
      },
    )

    progress.resetProgressBar()

    logger.info(
      `Processing audiobook complete, processed files saved to ${processedAudio}.`,
    )

    if (parsed.time) {
      processTiming.print()
    }
  }

  logger.info("Generating emissions...")

  progress.startProgressBar()

  const emissions =
    parsed.emissions ?? scratchPath(`estie-emissions-${randomUUID()}`)

  if (!parsed.emissions) {
    stack.defer(() => {
      rmSync(emissions, { recursive: true, force: true })
    })
  }

  const emitTiming = await emit(processedAudio, emissions, {
    ...parsed,
    language: primaryLocale,
    signal,
    logger,
    onProgress: (value) => {
      progress.updateProgressBar(value)
    },
  })

  progress.resetProgressBar()

  logger.info(
    `Generating emissions for audiobook complete, emissions saved to ${emissions}.`,
  )

  if (parsed.time) {
    emitTiming.print()
  }

  const markedup =
    parsed.textRef === "id-fragment"
      ? (parsed.markedup ?? scratchPath(`estie-markedup-${randomUUID()}.epub`))
      : input

  if (parsed.textRef === "id-fragment") {
    logger.info("Marking up EPUB...")

    progress.startProgressBar()

    if (!parsed.markedup) {
      stack.defer(() => {
        rmSync(markedup, { recursive: true, force: true })
      })
    }

    const markupTiming = await markup(input, markedup, {
      granularity: parsed.granularity,
      primaryLocale,
      logger,
      onProgress: (value) => {
        progress.updateProgressBar(value)
      },
    })

    progress.resetProgressBar()

    logger.info(`Markup complete, marked up EPUB saved to ${markedup}.`)

    if (parsed.time) {
      markupTiming.print()
    }
  } else {
    logger.info("Skipping markup, text-ref set to text-fragment")
  }

  logger.info("Aligning EPUB with audiobook...")

  progress.startProgressBar()

  const timing = await ctcAlign(
    markedup,
    parsed.output,
    emissions,
    processedAudio,
    {
      granularity: parsed.granularity,
      textRef: parsed.textRef,
      outFormat: parsed.outFormat,
      primaryLocale: parsed.language,
      reportsPath: parsed.reports,
      logger,
      onProgress: (value) => {
        progress.updateProgressBar(value)
      },
      gapSeconds: parsed.gapSeconds,
      audioChapterSeconds: parsed.audioChapterSeconds,
      dropUnread: parsed.dropUnread,
    },
  )

  progress.resetProgressBar()

  logger.info(`Alignment complete, aligned EPUB saved to ${parsed.output}`)

  if (parsed.time) {
    timing.print("Align EPUB and audiobook")
  }
}
