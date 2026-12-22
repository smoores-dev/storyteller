"use client"

import { useReducer } from "react"

import { useTranslation } from "@storyteller/intl"
import { FieldError } from "@storyteller/web-ui/field"
import { Input } from "@storyteller/web-ui/input"

import {
  resolveScheduleInterval,
  scheduleIntervalReducer,
} from "./schedule-interval-state"

export function useScheduleInterval(cron: string | null) {
  const [state, dispatch] = useReducer(scheduleIntervalReducer, {})

  return {
    ...resolveScheduleInterval(cron, state),
    onChange(draft: string) {
      dispatch({ type: "editInterval", draft })
    },
    onCronChange() {
      dispatch({ type: "editCron" })
    },
    switchMode(advanced: boolean) {
      dispatch({ type: "switchMode", advanced })
    },
    reset() {
      dispatch({ type: "reset" })
    },
  }
}

export type ScheduleInterval = ReturnType<typeof useScheduleInterval>

export function ScheduleIntervalError({
  interval,
}: {
  interval: ScheduleInterval
}) {
  const t = useTranslation("SettingsPage")
  if (!interval.invalid) return null
  return (
    <FieldError>
      {t(interval.advanced ? "emptyCronExpression" : "invalidScheduleInterval")}
    </FieldError>
  )
}

export function ScheduleIntervalInput({
  id,
  interval,
  className,
}: {
  id: string
  interval: ScheduleInterval
  className?: string
}) {
  return (
    <>
      <Input
        id={id}
        className={className}
        type="number"
        min={1}
        required={interval.invalid}
        value={interval.value}
        onChange={(event) => {
          interval.onChange(event.target.value)
        }}
        aria-invalid={interval.invalid}
      />
      <ScheduleIntervalError interval={interval} />
    </>
  )
}
