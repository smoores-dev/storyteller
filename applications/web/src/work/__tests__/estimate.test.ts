import { describe, expect, it } from "vitest"

import { SETTINGS_DEFAULTS } from "@/database/settingsTypes"
import { estimateAlignment } from "@/work/estimate"
import { type JobStats } from "@/work/jobStats"
import { buildRunConfig } from "@/work/runConfig"

const config = buildRunConfig(SETTINGS_DEFAULTS, null, {
  ctcEngine: "ctc-local",
})

function row(aligner: string | undefined, transcribeMs: number) {
  return {
    config: { ...config, ...(aligner && { aligner }) },
    restart: false as const,
    stats: {
      audioDurationSeconds: 100,
      stages: { TRANSCRIBE_CHAPTERS: transcribeMs, SYNC_CHAPTERS: 1_000 },
    } as JobStats,
  }
}

describe("estimateAlignment", () => {
  it("ignores runs from the removed Whisper aligner", () => {
    const result = estimateAlignment(
      { audioDurationSeconds: 100, engine: "ctc-local", restart: false },
      [row(undefined, 10_000), row("ctc", 10_000), row("whisper", 900_000)],
    )

    expect(result).toMatchObject({ estimateSeconds: 11, sampleSize: 2 })
  })
})
