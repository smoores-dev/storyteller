import { useCallback, useRef, useState } from "react"

export function useReportSelection(
  openHref: string | null,
  setOpenHref: (href: string | null) => void,
) {
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set())
  const anchor = useRef<string | null>(null)

  const toggleChecked = useCallback(
    (key: string, extend: boolean, order: readonly string[]) => {
      setChecked((previous) => {
        const next = new Set(previous)
        const from =
          anchor.current === null ? -1 : order.indexOf(anchor.current)
        const to = order.indexOf(key)
        if (extend && from >= 0 && to >= 0) {
          for (const item of order.slice(
            Math.min(from, to),
            Math.max(from, to) + 1,
          )) {
            next.add(item)
          }
          return next
        }
        if (next.has(key)) next.delete(key)
        else next.add(key)
        anchor.current = key
        return next
      })
    },
    [],
  )

  const setManyChecked = useCallback((keys: readonly string[], on: boolean) => {
    setChecked((previous) => {
      const next = new Set(previous)
      for (const key of keys) {
        if (on) next.add(key)
        else next.delete(key)
      }
      return next
    })
  }, [])

  const clearChecked = useCallback(() => {
    setChecked(new Set())
    anchor.current = null
  }, [])

  return {
    openHref,
    setOpenHref,
    checked,
    toggleChecked,
    setManyChecked,
    clearChecked,
  }
}

export type ReportSelection = ReturnType<typeof useReportSelection>
