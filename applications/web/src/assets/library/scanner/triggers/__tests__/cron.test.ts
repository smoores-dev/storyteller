import { describe, expect, it } from "vitest"

import {
  cronExpressionToMinutes,
  minutesToCronExpression,
} from "@/assets/library/scanner/triggers/cron"

describe("simple schedule intervals", () => {
  it.each([
    [1, "*/1 * * * *"],
    [15, "*/15 * * * *"],
    [60, "0 */1 * * *"],
    [120, "0 */2 * * *"],
    [1440, "0 */24 * * *"],
  ] as const)("round trips %i minutes", (minutes, cron) => {
    expect(minutesToCronExpression(minutes)).toBe(cron)
    expect(cronExpressionToMinutes(cron)).toBe(minutes)
  })

  it.each([-1, 0, 1.5, 14, 90, 144, 300, 604, 6000, NaN])(
    "rejects %i minutes instead of changing the schedule",
    (minutes) => {
      expect(minutesToCronExpression(minutes)).toBeNull()
    },
  )

  it.each([
    "30 */1 * * *",
    "*/14 * * * *",
    "0 */5 * * *",
    "0 4 * * *",
    "0 */2 * * 1",
    "0,30 */2 * * *",
  ])("keeps %s in advanced mode", (cron) => {
    expect(cronExpressionToMinutes(cron)).toBeNull()
  })

  it("recognizes daily schedules in both forms", () => {
    expect(cronExpressionToMinutes("0 0 * * *")).toBe(1440)
    expect(cronExpressionToMinutes("0 */24 * * *")).toBe(1440)
  })
})
