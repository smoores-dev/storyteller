import { clamp } from "./math"

export interface Step {
  top: number
  start: number
  end: number
}

interface Pin {
  step: number
  at: number
  arrived: boolean
}

export function createScrollTrack() {
  let steps: Step[] = []
  let pin: Pin | null = null

  const progressOf = ({ top, start, end }: Step) =>
    clamp((start - (top - scrollY)) / (start - end))

  const pinned = ({ at, arrived }: Pin, progress: number) =>
    arrived
      ? Math.min(1, progress / at)
      : Math.max(0, (progress - at) / (1 - at))

  return {
    get pinned() {
      return pin !== null
    },
    place(next: Step[]) {
      steps = next
    },
    position() {
      const progress = steps.map(progressOf)
      const moving = progress.findIndex((amount) => amount > 0 && amount < 1)
      const total = progress.reduce((sum, amount) => sum + amount, 0)

      if (pin?.step !== moving) {
        pin = null
      }

      return pin
        ? total - progress[moving] + pinned(pin, progress[moving])
        : total
    },
    settle(position: number, direction: 1 | -1) {
      const scene = Math.floor(position)
      const arrived = position - scene > (direction > 0 ? 0.32 : 0.68)
      pin = {
        step: scene,
        at: clamp(progressOf(steps[scene]), 0.02, 0.98),
        arrived,
      }
      return scene + (arrived ? 1 : 0)
    },
  }
}
