import { message, or } from "@optique/core"
import { run } from "@optique/run"

import packageJson from "../package.json" with { type: "json" }

import { alignCommand } from "./commands/align/parse.ts"
import { emitCommand } from "./commands/emit/parse.ts"
import { markupCommand } from "./commands/markup/parse.ts"
import { modelsCommand } from "./commands/models/parse.ts"
import { pipelineCommand } from "./commands/pipeline/parse.ts"
import { processCommand } from "./commands/process/parse.ts"
import { serveCommand } from "./commands/serve/parse.ts"
import { snapshotCommand } from "./commands/snapshot/parse.ts"
import { upgradeEpubCommand } from "./commands/upgradeEpub/parse.ts"

export const parser = or(
  processCommand,
  emitCommand,
  upgradeEpubCommand,
  markupCommand,
  alignCommand,
  pipelineCommand,
  snapshotCommand,
  serveCommand,
  modelsCommand,
)

export const runOptions = {
  programName: "estie",
  showChoices: true,
  showDefault: true,
  version: packageJson.version,
  completion: "command",
  help: "both",
  brief: message`A CLI to automatically align audiobooks and EPUB files,
producing EPUBs with Media Overlays.

estie can be called with no subcommand to run a full alignment pipeline
on a set of input files, or run with one subcommend at a time (process,
emit, markup, align) to run individual alignment steps.

Run estie help [subcommand] to see arguments and examples for individual
subcommands. The arguments listed below are for the top-level command, which
runs the entire alignment pipeline.

`,
  examples: message`To run the CTC aligner on an input audiobook and ebook (the --emissions flag is just used for caching emissions output in the case of a re-run):

estie --audiobook ./peter-and-wendy/audiobook --epub "./peter-and-wendy/text/Peter and Wendy.epub" --emissions ./cache/peter-and-wendy/emissions --output "./peter-and-wendy/aligned/Peter and Wendy (readaloud).epub"

To run just the emissions step on an Apple computer with MLX and the quartznet model:

estie emit --model quartznet15x5 --language en --device mlx --dtype fp16 ./peter-and-wendy/audiobook ./cache/peter-and-wendy/emissions

To run just the markup step with multi-level (sentence and word) granularity:

estie markup --granularity word --language en "./peter-and-wendy/text/Peter and Wendy.epub" "./cache/peter-and-wendy/markedup/Peter and Wendy (marked up).epub"

To run just the align step on the output of the emissions and markup examples:

estie align --audiobook ./peter-and-wendy/audiobook --epub "./cache/peter-and-wendy/markedup/Peter and Wendy (marked up).epub" --emissions ./cache/peter-and-wendy/emissions --output "./peter-and-wendy/aligned/Peter and Wendy (readaloud).epub"
`,
} as const

const alignActions = new Set<string>([
  "process",
  "emit",
  "upgrade-epub",
  "markup",
  "align",
  "pipeline",
  "snapshot",
])

export async function main(
  args: readonly string[] = process.argv.slice(2),
): Promise<void> {
  const parsed = run(parser, { ...runOptions, args })

  if (parsed.action === "serve") {
    const { runServe } = await import("./commands/serve/run.ts")
    await runServe(parsed)
    return
  }

  if (parsed.action === "models") {
    const { runModels } = await import("./commands/models/run.ts")
    await runModels(parsed)
    return
  }

  const controller = new AbortController()
  const { createLogger } = await import("./common/logging.ts")
  const { createProgressBar } = await import("./common/progress.ts")
  const isUpgrade = parsed.action === "upgrade-epub"
  const logger = createLogger(isUpgrade ? "warn" : parsed.logLevel)
  const progress = createProgressBar({
    action: parsed.action,
    noProgress: isUpgrade ? true : parsed.noProgress,
    logLevel: isUpgrade ? "warn" : parsed.logLevel,
  })
  const isAlignCommand = alignActions.has(parsed.action)

  if (isAlignCommand) {
    process.on("SIGINT", () => {
      controller.abort()
      try {
        progress.stop()
      } finally {
        process.exit(130)
      }
    })
  }

  using stack = new DisposableStack()
  stack.defer(() => {
    progress.stop()
  })

  if (isAlignCommand) {
    progress.resetProgressBar()
    progress.startProgressBar()
  }

  const context = {
    signal: controller.signal,
    logger,
    progress,
    stack,
  }

  switch (parsed.action) {
    case "process": {
      const { runProcess } = await import("./commands/process/run.ts")
      await runProcess(parsed, context)
      break
    }

    case "emit": {
      const { runEmit } = await import("./commands/emit/run.ts")
      await runEmit(parsed, context)
      break
    }

    case "upgrade-epub": {
      const { runUpgradeEpub } = await import("./commands/upgradeEpub/run.ts")
      await runUpgradeEpub(parsed)
      break
    }

    case "markup": {
      const { runMarkup } = await import("./commands/markup/run.ts")
      await runMarkup(parsed, context)
      break
    }

    case "align": {
      const { runAlign } = await import("./commands/align/run.ts")
      await runAlign(parsed, context)
      break
    }

    case "pipeline": {
      const { runPipeline } = await import("./commands/pipeline/run.ts")
      await runPipeline(parsed, context)
      break
    }

    case "snapshot": {
      const { runSnapshot } = await import("./commands/snapshot/run.ts")
      await runSnapshot(parsed)
      break
    }
  }
}
