import { Presets, SingleBar } from "cli-progress"
import { type Logger } from "pino"

export interface ProgressBar {
  resetProgressBar(): void
  startProgressBar(): void
  updateProgressBar(progress: number): void
  stop(): void
}

export interface CommandContext {
  signal: AbortSignal
  logger: Logger
  progress: ProgressBar
  stack: DisposableStack
}

export function createProgressBar(options: {
  action: string
  noProgress: boolean
  logLevel: string
}): ProgressBar {
  let progressBar: SingleBar | undefined

  function resetProgressBar() {
    progressBar?.stop()
    progressBar = new SingleBar(
      { etaBuffer: 4, hideCursor: null, noTTYOutput: !process.stderr.isTTY },
      Presets.shades_classic,
    )
  }

  function startProgressBar() {
    if (options.action === "upgrade-epub") return
    if (!options.noProgress && options.logLevel === "silent") {
      progressBar?.start(100, 0)
    }
  }

  function updateProgressBar(progress: number) {
    if (options.action === "upgrade-epub") return
    if (options.noProgress || options.logLevel !== "silent") return
    if (!progressBar) return

    const floored = Math.floor(progress * 100)
    if (floored === Math.floor(progressBar.getProgress() * 100)) return
    progressBar.update(floored)
  }

  return {
    resetProgressBar,
    startProgressBar,
    updateProgressBar,
    stop: () => progressBar?.stop(),
  }
}
