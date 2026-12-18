#!/usr/bin/env node

import { randomUUID } from "node:crypto"
import { rmSync } from "node:fs"
import { basename } from "node:path"

import {
  constant,
  integer,
  merge,
  message,
  object,
  option,
  optional,
  or,
  withDefault,
} from "@optique/core"
import { run } from "@optique/run"
import { path } from "@optique/run/valueparser"
import { Presets, SingleBar } from "cli-progress"

import { Epub } from "@storyteller/epub"
import { scratchPath } from "@storyteller/fs"

import packageJson from "../../package.json" with { type: "json" }
import { ctcAlign } from "../align/ctc/align.ts"
import { alignCommand, alignParser } from "../align/parse.ts"
import { createLogger } from "../common/logging.ts"
import {
  autoUpgradeParser,
  granularityParser,
  languageParser,
  loggingParser,
  removeNcxParser,
} from "../common/parse.ts"
import { emit } from "../emit/emit.ts"
import { emitCommand, emitParser } from "../emit/parse.ts"
import { markup } from "../markup/markup.ts"
import { markupCommand } from "../markup/parse.ts"
import { processCommand, processParser } from "../process/parse.ts"
import { processAudiobook } from "../process/processAudiobook.ts"
import { snapshotCtcAlignment } from "../snapshot/ctc/snapshot.ts"
import { snapshotCommand } from "../snapshot/parse.ts"
import { upgradeEpubCommand } from "../upgradeEpub/parse.ts"
import { upgradeEpub } from "../upgradeEpub/upgradeEpub.ts"

const pipelineCommand = merge(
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
    output: option("--output", path({ type: "file", extensions: [".epub"] })),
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

const parser = or(
  processCommand,
  emitCommand,
  upgradeEpubCommand,
  markupCommand,
  alignCommand,
  pipelineCommand,
  snapshotCommand,
)

async function main() {
  process.on("SIGINT", () => {
    try {
      progressBar.stop()
    } finally {
      process.exit(130)
    }
  })

  const parsed = run(parser, {
    showChoices: true,
    showDefault: true,
    version: packageJson.version,
    completion: "command",
    help: "both",
    brief: message`A CLI to automatically align audiobooks and EPUB files,
producing EPUBs with Media Overlays.

stalign can be called with no subcommand to run a full alignment pipeline
on a set of input files, or run with one subcommend at a time (process,
emit, markup, align) to run individual alignment steps.

Run stalign help [subcommand] to see arguments and examples for individual
subcommands. The arguments listed below are for the top-level command, which
runs the entire alignment pipeline.

`,
    examples: message`To run the CTC aligner on an input audiobook and ebook (the --emissions flag is just used for caching emissions output in the case of a re-run):

stalign --audiobook ./peter-and-wendy/audiobook --epub "./peter-and-wendy/text/Peter and Wendy.epub" --emissions ./cache/peter-and-wendy/emissions --output "./peter-and-wendy/aligned/Peter and Wendy (readaloud).epub"

To run just the emissions step on an Apple computer with MLX and the quartznet model:

staling emit --model quartznet15x5 --language en --device mlx --dtype fp16 ./peter-and-wendy/audiobook ./cache/peter-and-wendy/emissions

To run just the markup step with multi-level (sentence and word) granularity:

stalign markup --granularity word --language en "./peter-and-wendy/text/Peter and Wendy.epub" "./cache/peter-and-wendy/markedup/Peter and Wendy (marked up).epub"

To run just the align step on the output of the emissions and markup examples:

stalign align --audiobook ./peter-and-wendy/audiobook --epub "./cache/peter-and-wendy/markedup/Peter and Wendy (marked up).epub" --emissions ./cache/peter-and-wendy/emissions --output "./peter-and-wendy/aligned/Peter and Wendy (readaloud).epub"
`,
  })

  const controller = new AbortController()

  let progressBar!: SingleBar

  function resetProgressBar() {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    progressBar?.stop()

    progressBar = new SingleBar(
      { etaBuffer: 4, hideCursor: null, noTTYOutput: !process.stderr.isTTY },
      Presets.shades_classic,
    )
  }

  function startProgressBar() {
    if (parsed.action === "upgrade-epub") return

    if (!parsed.noProgress && parsed.logLevel === "silent") {
      progressBar.start(100, 0)
    }
  }

  function updateProgressBar(progress: number) {
    if (parsed.action === "upgrade-epub") return
    if (parsed.noProgress || parsed.logLevel !== "silent") {
      return
    }

    const floored = Math.floor(progress * 100)
    if (floored === Math.floor(progressBar.getProgress() * 100)) {
      return
    }

    progressBar.update(floored)
  }

  resetProgressBar()

  process.on("SIGINT", () => {
    controller.abort()
    process.exit()
  })

  using stack = new DisposableStack()
  stack.defer(() => {
    progressBar.stop()
  })

  startProgressBar()

  const logger = createLogger(
    parsed.action === "upgrade-epub" ? "warn" : parsed.logLevel,
  )

  switch (parsed.action) {
    case "process": {
      const { timing } = await processAudiobook(parsed.input, parsed.output, {
        encoding: { codec: parsed.codec, bitrate: parsed.bitrate },
        parallelism: parsed.parallelism,
        signal: controller.signal,
        logger,
        onProgress: updateProgressBar,
      })

      if (parsed.time) {
        timing.print("Process audiobook")
      }

      break
    }

    case "emit": {
      await emit(parsed.input, parsed.output, {
        ...parsed,
        onProgress: updateProgressBar,
        logger,
      })
      break
    }

    case "upgrade-epub": {
      await upgradeEpub(parsed.input, parsed.output, {
        removeNcx: parsed.removeNcx,
      })
      break
    }

    case "markup": {
      let input = parsed.input
      if (parsed.autoupgrade) {
        logger.info("Upgrading EPUB 2 to EPUB 3")
        input = scratchPath(
          `stalign-autoupgrade-${randomUUID()}`,
          basename(parsed.input),
        )
        await upgradeEpub(parsed.input, input, { removeNcx: parsed.removeNcx })
      }

      const timing = await markup(input, parsed.output, {
        primaryLocale: parsed.language ?? new Intl.Locale("en-US"),
        granularity: parsed.granularity,
        logger,
        onProgress: updateProgressBar,
      })

      if (parsed.time) {
        timing.print("Mark up EPUB")
      }

      break
    }

    case "align": {
      let input = parsed.epub
      if (parsed.autoupgrade) {
        logger.info("Upgrading EPUB 2 to EPUB 3")
        input = scratchPath(
          `stalign-autoupgrade-${randomUUID()}`,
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
          logger,
          onProgress: updateProgressBar,
          gapSeconds: parsed.gapSeconds,
          audioChapterSeconds: parsed.audioChapterSeconds,
          dropUnread: parsed.dropUnread,
        },
      )

      if (parsed.time) {
        timing.print("Align EPUB and audiobook")
      }

      break
    }

    case "pipeline": {
      let input = parsed.epub
      if (parsed.autoupgrade) {
        logger.info("Upgrading EPUB 2 to EPUB 3")
        input = scratchPath(
          `stalign-autoupgrade-${randomUUID()}`,
          basename(parsed.epub),
        )
        await upgradeEpub(parsed.epub, input, { removeNcx: parsed.removeNcx })
      }

      using epub = await Epub.from(input)

      const primaryLocale =
        parsed.language ??
        (await epub.getLanguage()) ??
        new Intl.Locale("en-US")

      epub.discardAndClose()

      const skipProcessing = parsed.codec === "copy"
      const processedAudio = skipProcessing
        ? parsed.audiobook
        : (parsed.processedAudio ??
          scratchPath(`stalign-processed-${randomUUID()}`))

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
            signal: controller.signal,
            onProgress: updateProgressBar,
          },
        )

        resetProgressBar()

        logger.info(
          `Processing audiobook complete, processed files saved to ${processedAudio}.`,
        )

        if (parsed.time) {
          processTiming.print()
        }
      }

      logger.info("Generating emissions...")

      startProgressBar()

      const emissions =
        parsed.emissions ?? scratchPath(`stalign-emissions-${randomUUID()}`)

      if (!parsed.emissions) {
        stack.defer(() => {
          rmSync(emissions, { recursive: true, force: true })
        })
      }

      const emitTiming = await emit(processedAudio, emissions, {
        ...parsed,
        language: primaryLocale,
        signal: controller.signal,
        logger,
        onProgress: updateProgressBar,
      })

      resetProgressBar()

      logger.info(
        `Generating emissions for audiobook complete, emissions saved to ${emissions}.`,
      )

      if (parsed.time) {
        emitTiming.print()
      }

      const markedup =
        parsed.textRef === "id-fragment"
          ? (parsed.markedup ??
            scratchPath(`stalign-markedup-${randomUUID()}.epub`))
          : parsed.epub

      if (parsed.textRef === "id-fragment") {
        logger.info("Marking up EPUB...")

        startProgressBar()

        if (!parsed.markedup) {
          stack.defer(() => {
            rmSync(markedup, { recursive: true, force: true })
          })
        }

        const markupTiming = await markup(input, markedup, {
          granularity: parsed.granularity,
          primaryLocale,
          logger,
          onProgress: updateProgressBar,
        })

        resetProgressBar()

        logger.info(`Markup complete, marked up EPUB saved to ${markedup}.`)

        if (parsed.time) {
          markupTiming.print()
        }
      } else {
        logger.info("Skipping markup, text-ref set to text-fragment")
      }

      logger.info("Aligning EPUB with audiobook...")

      startProgressBar()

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
          onProgress: updateProgressBar,
          gapSeconds: parsed.gapSeconds,
          audioChapterSeconds: parsed.audioChapterSeconds,
          dropUnread: parsed.dropUnread,
        },
      )

      resetProgressBar()

      logger.info(`Alignment complete, aligned EPUB saved to ${parsed.output}`)

      if (parsed.time) {
        timing.print("Align EPUB and audiobook")
      }
      break
    }

    case "snapshot": {
      await snapshotCtcAlignment(parsed.epub, parsed.emissions, parsed.output)
    }
  }
}

main().catch((e: unknown) => {
  console.error(e)
  process.exitCode = 1
})
