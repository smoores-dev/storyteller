"use client"

import { useMemo, useState } from "react"

import { useReviewer } from "./ReviewerContext.tsx"

export type Storage = {
  read: <T extends string | number>(
    key: string,
    parse: (raw: string) => T | null,
    fallback: T,
  ) => T
  write: (key: string, value: string) => void
}

export function useStorage(): Storage {
  const { storageKeyPrefix } = useReviewer()

  return useMemo<Storage>(
    () => ({
      read: (key, parse, fallback) => {
        if (storageKeyPrefix === null || typeof window === "undefined") {
          return fallback
        }
        try {
          const raw = window.localStorage.getItem(`${storageKeyPrefix}:${key}`)
          return raw === null ? fallback : (parse(raw) ?? fallback)
        } catch {
          return fallback
        }
      },
      write: (key, value) => {
        if (storageKeyPrefix === null) return
        try {
          window.localStorage.setItem(`${storageKeyPrefix}:${key}`, value)
        } catch {
          return
        }
      },
    }),
    [storageKeyPrefix],
  )
}

export function useStoredState<T extends string | number>(
  key: string,
  parse: (raw: string) => T | null,
  fallback: T,
): [T, (next: T) => void] {
  const storage = useStorage()
  const [value, setValue] = useState(() => storage.read(key, parse, fallback))

  return [
    value,
    (next: T) => {
      setValue(next)
      storage.write(key, String(next))
    },
  ]
}
