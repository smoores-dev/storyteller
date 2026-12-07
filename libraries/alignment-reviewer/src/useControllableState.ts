"use client"

import { useCallback, useLayoutEffect, useRef, useState } from "react"

export function useControllableState<T>(
  controlled: T | undefined,
  onChange: ((value: T) => void) | undefined,
  initial: T | (() => T),
): [T, (value: T) => void] {
  const [uncontrolled, setUncontrolled] = useState(initial)
  const latest = useRef({ controlled, onChange })

  useLayoutEffect(() => {
    latest.current = { controlled, onChange }
  })

  const setValue = useCallback((next: T) => {
    if (latest.current.controlled === undefined) setUncontrolled(() => next)
    latest.current.onChange?.(next)
  }, [])

  return [controlled === undefined ? uncontrolled : controlled, setValue]
}
