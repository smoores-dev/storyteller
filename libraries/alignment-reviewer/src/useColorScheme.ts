"use client"

import { useSyncExternalStore } from "react"

export type Theme = "light" | "dark" | "system"

const DARK_QUERY = "(prefers-color-scheme: dark)"

function subscribe(listener: () => void) {
  const query = window.matchMedia(DARK_QUERY)
  query.addEventListener("change", listener)
  return () => {
    query.removeEventListener("change", listener)
  }
}

function prefersDark() {
  return window.matchMedia(DARK_QUERY).matches
}

export function useColorScheme(
  theme: Theme | undefined,
): "light" | "dark" | undefined {
  const systemDark = useSyncExternalStore(subscribe, prefersDark, () => false)
  if (theme === "system") return systemDark ? "dark" : "light"
  return theme
}
