import {
  cronExpressionToMinutes,
  minutesToCronExpression,
} from "@/assets/library/scanner/triggers/cron"

export type ScheduleIntervalState = {
  draft?: string
  advanced?: boolean
}

export type ScheduleIntervalAction =
  | { type: "editInterval"; draft: string }
  | { type: "editCron" }
  | { type: "switchMode"; advanced: boolean }
  | { type: "reset" }

export function scheduleIntervalReducer(
  state: ScheduleIntervalState,
  action: ScheduleIntervalAction,
): ScheduleIntervalState {
  switch (action.type) {
    case "editInterval":
      return { ...state, draft: action.draft }
    case "editCron":
      // Half-typed cron can look like a simple interval. Stay in advanced mode
      // so the field isn't replaced while the user is typing in it.
      return { advanced: true }
    case "switchMode":
      return { advanced: action.advanced }
    case "reset":
      return {}
  }
}

export function resolveScheduleInterval(
  cron: string | null,
  { draft, advanced }: ScheduleIntervalState,
) {
  const minutes = cron ? cronExpressionToMinutes(cron) : null
  const expression =
    draft === undefined ? cron : minutesToCronExpression(Number(draft))
  // Null means switched off. An empty string that the user just left behind by
  // clearing the field is an unfinished edit, so keep the schedule on.
  const enabled = !!cron || (cron === "" && advanced !== undefined)

  return {
    enabled,
    changed: expression !== cron,
    expression,
    invalid: enabled && !expression?.trim(),
    advanced: advanced ?? minutes === null,
    value: draft ?? String(minutes ?? ""),
  }
}
