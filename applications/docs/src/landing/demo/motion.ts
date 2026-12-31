import ExecutionEnvironment from "@docusaurus/ExecutionEnvironment"
import { createStorageSlot } from "@docusaurus/theme-common"
import { useSyncExternalStore } from "react"

const storage = createStorageSlot("storyteller-motion")
const listeners = new Set<() => void>()

export const motion = {
  on: false,
  choose(on: boolean) {
    storage.set(on ? "on" : "off")
    update(on)
  },
  watch(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}

function update(on: boolean) {
  motion.on = on
  listeners.forEach((listener) => listener())
}

if (ExecutionEnvironment.canUseDOM) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  const wanted = () => {
    const choice = storage.get()
    return choice ? choice === "on" : !reduced.matches
  }

  motion.on = wanted()
  reduced.addEventListener("change", () => update(wanted()))
}

export const useMotion = () =>
  useSyncExternalStore(
    motion.watch,
    () => motion.on,
    () => false,
  )
