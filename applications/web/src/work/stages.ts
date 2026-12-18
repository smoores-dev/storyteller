import type { RestartMode } from "./distributor"

export const STAGES = ["TRANSCRIBE_CHAPTERS", "SYNC_CHAPTERS"] as const

export type Stage = (typeof STAGES)[number]

export function stageStartIndex(stage: string | null | undefined): number {
  return Math.max(STAGES.indexOf(stage as Stage), 0)
}

export function getStartStage(
  restart: RestartMode,
  currentStage: Stage | null | undefined,
): Stage {
  if (restart === "full" || restart === "transcription")
    return "TRANSCRIBE_CHAPTERS"
  if (restart === "sync") return "SYNC_CHAPTERS"
  return currentStage ?? "TRANSCRIBE_CHAPTERS"
}
