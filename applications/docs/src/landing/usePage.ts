import { useEffect, useState, useSyncExternalStore } from "react"

const watchVisibility = (listener: () => void) => {
  document.addEventListener("visibilitychange", listener)
  return () => document.removeEventListener("visibilitychange", listener)
}

export const usePageVisible = () =>
  useSyncExternalStore(
    watchVisibility,
    () => !document.hidden,
    () => false,
  )

export function useScrolled() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const check = () => {
      if (scrollY > 0) {
        setScrolled(true)
        controller.abort()
      }
    }

    addEventListener("scroll", check, {
      passive: true,
      signal: controller.signal,
    })
    check()
    return () => controller.abort()
  }, [])

  return scrolled
}
