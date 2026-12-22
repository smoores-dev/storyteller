// Cron steps restart at each hour or day boundary. Only accept steps that
// divide the entire period, otherwise the final gap would be shorter.
export function minutesToCronExpression(minutes: number): string | null {
  if (!Number.isInteger(minutes) || minutes < 1) return null
  if (minutes < 60 && 60 % minutes === 0) {
    return `*/${minutes} * * * *`
  }

  const hours = minutes / 60
  if (Number.isInteger(hours) && 24 % hours === 0) {
    return `0 */${hours} * * *`
  }
  return null
}

export function cronExpressionToMinutes(expression: string): number | null {
  const cron = expression.trim().replace(/\s+/g, " ")
  if (cron === "* * * * *") return 1
  if (cron === "0 * * * *") return 60
  if (cron === "0 0 * * *") return 1440

  // A nonzero minute in an hourly expression is an offset, not duration.
  const minuteStep = /^\*\/(\d+) \* \* \* \*$/.exec(cron)
  const hourStep = /^0 \*\/(\d+) \* \* \*$/.exec(cron)
  if (!minuteStep && !hourStep) return null

  const minutes = minuteStep
    ? Number(minuteStep[1])
    : Number(hourStep?.[1]) * 60
  return minutesToCronExpression(minutes) === cron ? minutes : null
}
