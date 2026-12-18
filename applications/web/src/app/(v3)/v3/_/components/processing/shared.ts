import { type DisplayJob } from "@/database/jobs"
import { STAGES, type Stage } from "@/work/stages"

export type ProcessingStatus =
  | "queued"
  | "running"
  | "paused"
  | "done"
  | "error"

export type ProcessingView = {
  stage: Stage | null
  // progress within the current stage, 0..1
  stageProgress: number
  status: ProcessingStatus
}

function normalizeStatus(status: string): ProcessingStatus {
  switch (status) {
    case "RUNNING":
      return "running"
    case "QUEUED":
      return "queued"
    case "PAUSED":
      return "paused"
    case "DONE":
      return "done"
    default:
      return "error"
  }
}

export function jobToView(
  job: Pick<DisplayJob, "status" | "stage" | "progress">,
): ProcessingView {
  return {
    stage: job.stage,
    stageProgress: job.progress,
    status: normalizeStatus(job.status),
  }
}

// overall progress across the two stages, 0..1.
export function overallProgress(view: ProcessingView): number {
  if (view.status === "done") return 1
  if (view.stage == null) return view.stageProgress
  const index = STAGES.indexOf(view.stage)
  return (index + view.stageProgress) / STAGES.length
}
