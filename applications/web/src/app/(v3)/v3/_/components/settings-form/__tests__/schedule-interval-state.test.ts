import { describe, expect, it } from "vitest"

import {
  type ScheduleIntervalAction,
  type ScheduleIntervalState,
  resolveScheduleInterval,
  scheduleIntervalReducer,
} from "@/app/(v3)/v3/_/components/settings-form/schedule-interval-state"

function after(...actions: ScheduleIntervalAction[]) {
  return actions.reduce<ScheduleIntervalState>(scheduleIntervalReducer, {})
}

function typed(draft: string) {
  return after({ type: "editInterval", draft })
}

describe("editing the simple interval", () => {
  it("shows exactly what was typed at every step from 15 to 1440", () => {
    for (const draft of ["1", "", "1", "14", "144", "1440"]) {
      expect(resolveScheduleInterval("*/15 * * * *", typed(draft)).value).toBe(
        draft,
      )
    }
    expect(
      resolveScheduleInterval("*/15 * * * *", typed("1440")),
    ).toMatchObject({
      expression: "0 */24 * * *",
      changed: true,
      invalid: false,
    })
  })

  it.each(["", "14", "90", "1.5"])("marks %j as invalid", (draft) => {
    expect(resolveScheduleInterval("*/15 * * * *", typed(draft))).toMatchObject(
      {
        value: draft,
        expression: null,
        invalid: true,
        advanced: false,
      },
    )
  })

  it("is unchanged when the saved interval is typed again", () => {
    expect(resolveScheduleInterval("*/15 * * * *", typed("15"))).toMatchObject({
      changed: false,
      invalid: false,
    })
  })
})

describe("choosing between simple and advanced mode", () => {
  it.each([
    ["*/15 * * * *", false],
    ["0 4 * * *", true],
  ])("opens %s with advanced = %s", (cron, advanced) => {
    expect(resolveScheduleInterval(cron, {}).advanced).toBe(advanced)
  })

  it("stays advanced while a custom cron passes through simple intervals", () => {
    let state: ScheduleIntervalState = {}
    expect(resolveScheduleInterval("0 4 * * *", state).advanced).toBe(true)

    for (const cron of ["0 * * * *", "0 */ * * *", "0 */6 * * *"]) {
      state = scheduleIntervalReducer(state, { type: "editCron" })
      expect(resolveScheduleInterval(cron, state)).toMatchObject({
        advanced: true,
        expression: cron,
      })
    }
  })

  it("keeps a custom cron when switching to simple mode and back", () => {
    for (const advanced of [false, true]) {
      const state = after({ type: "switchMode", advanced })
      expect(resolveScheduleInterval("30 4 * * 1", state)).toMatchObject({
        advanced,
        expression: "30 4 * * 1",
        changed: false,
        invalid: false,
      })
    }
  })

  it.each([true, false])(
    "keeps a cleared cron open and invalid with advanced = %s",
    (advanced) => {
      const state = after(
        { type: "editCron" },
        { type: "switchMode", advanced },
      )
      expect(resolveScheduleInterval("", state)).toMatchObject({
        enabled: true,
        invalid: true,
        advanced,
      })
    },
  )

  it.each([null, ""])("treats a saved %j as switched off", (cron) => {
    expect(resolveScheduleInterval(cron, {})).toMatchObject({
      enabled: false,
      invalid: false,
    })
  })

  it("goes back to the mode that fits the cron after a reset", () => {
    const state = after({ type: "editCron" }, { type: "reset" })
    expect(resolveScheduleInterval("0 */6 * * *", state)).toMatchObject({
      advanced: false,
      value: "360",
    })
  })
})
