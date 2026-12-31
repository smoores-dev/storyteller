const STIFFNESS = 140
const DAMPING = 18
const MASS = 0.6
const SUBSTEPS = 4
const LONGEST_FRAME = 34
const SETTLED = 0.03

export function createSpring<Key extends string>(
  start: Record<Key, number>,
  paint: (values: Record<Key, number>) => void,
  signal: AbortSignal,
) {
  const keys = Object.keys(start) as Key[]
  const values = { ...start }
  const goal = { ...start }
  const speed = { ...start }
  keys.forEach((key) => (speed[key] = 0))

  let frame = 0
  let last = 0

  const advance = (key: Key, seconds: number) => {
    for (let i = 0; i < SUBSTEPS; i++) {
      const pull = -STIFFNESS * (values[key] - goal[key])
      const drag = -DAMPING * speed[key]
      speed[key] += ((pull + drag) / MASS) * (seconds / SUBSTEPS)
      values[key] += speed[key] * (seconds / SUBSTEPS)
    }

    if (
      Math.abs(values[key] - goal[key]) > SETTLED ||
      Math.abs(speed[key]) > SETTLED
    ) {
      return true
    }

    values[key] = goal[key]
    speed[key] = 0
    return false
  }

  const tick = (time: number) => {
    const elapsed = Math.min(LONGEST_FRAME, Math.max(0, time - last))
    last = time
    const moving = keys.filter((key) => advance(key, elapsed / 1000))
    paint(values)
    frame = moving.length > 0 ? requestAnimationFrame(tick) : 0
  }

  signal.addEventListener("abort", () => cancelAnimationFrame(frame))
  paint(values)

  return {
    repaint: () => paint(values),
    moveTo(next: Record<Key, number>) {
      keys.forEach((key) => (goal[key] = next[key]))
      if (!frame) {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
    },
    jumpTo(next: Record<Key, number>) {
      for (const key of keys) {
        goal[key] = next[key]
        values[key] = next[key]
        speed[key] = 0
      }

      cancelAnimationFrame(frame)
      frame = 0
      paint(values)
    },
  }
}
