import { find, setOpacity } from "./dom"
import { clamp, within } from "./math"
import type { Frame, Poses } from "./poses"
import type { PartId } from "./scenes"

interface Extra {
  elements: HTMLElement[]
  show(amount: number, frame: Frame, poses: Poses): void
}

export function createExtras(stage: HTMLElement) {
  const strap = find(stage, ".strap")
  const stand = find(stage, ".stand")
  const phone = find(stage, ".unit.phone")
  const watch = find(stage, ".unit.watch")
  const modes = find(stage, ".modes")

  const extras: Partial<Record<PartId, Extra>> = {
    open: {
      elements: [modes],
      show(amount) {
        setOpacity(modes, amount)
        modes.style.pointerEvents = amount > 0.9 ? "auto" : "none"
      },
    },
    watch: {
      elements: [strap],
      show(amount, { x, y, width, height }) {
        setOpacity(strap, amount)
        strap.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
        strap.style.width = `${width.toFixed(1)}px`
        strap.style.height = `${height.toFixed(1)}px`
      },
    },
    tv: {
      elements: [stand],
      show(amount, { x, y, width, height }) {
        setOpacity(stand, within(amount, 2 / 3, 1))
        stand.style.transform = `translate(${x.toFixed(1)}px,${(y + height - 1).toFixed(1)}px)`
        stand.style.width = `${width.toFixed(1)}px`
      },
    },
    apps: {
      elements: [phone, watch],
      show(amount, _frame, { apps }) {
        const rise = (
          element: HTMLElement,
          unit: "phone" | "watch",
          late: number,
        ) => {
          const { x, y, width } = apps[unit]
          const below = (1 - amount) * 90 * (1 + late * 2)
          setOpacity(element, clamp(within(amount, late, 1) * 1.6))
          element.style.width = `${width.toFixed(1)}px`
          element.style.transform = `translate(${x.toFixed(1)}px,${(y + below).toFixed(1)}px)`
        }

        rise(phone, "phone", 0)
        rise(watch, "watch", 0.25)
      },
    },
  }

  return {
    show(part: PartId, amount: number, frame: Frame, poses: Poses) {
      extras[part]?.show(amount, frame, poses)
    },
    hideAllBut(parts: PartId[]) {
      for (const [part, extra] of Object.entries(extras)) {
        if (!parts.includes(part as PartId)) {
          extra.elements.forEach((element) => setOpacity(element, 0))
        }
      }

      if (!parts.includes("watch")) {
        strap.style.width = "0"
        strap.style.height = "0"
      }
    },
  }
}
