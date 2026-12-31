export const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value))

export const lerp = (from: number, to: number, amount: number) =>
  from + (to - from) * amount

export const within = (value: number, from: number, to: number) =>
  clamp((value - from) / (to - from))

export const easeInOut = (amount: number) =>
  amount < 0.5 ? 4 * amount ** 3 : 1 - (2 - 2 * amount) ** 3 / 2

export const clock = (seconds: number) => {
  const rounded = Math.max(0, Math.round(seconds))
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}`
}
