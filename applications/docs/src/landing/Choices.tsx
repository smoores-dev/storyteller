import clsx from "clsx"
import React, { type ReactNode, useEffect, useId, useRef } from "react"

import "./Choices.css"

interface Choice<Id extends string> {
  id: Id
  name: string
  stay: number
  text: ReactNode
}

const READING_TIME = 45
const PAUSE_AFTER_MOUSE = 1600

const sweep = (button: Element, insets: [string, string], options: object) =>
  button.animate(
    { clipPath: insets.map((inset) => `inset(${inset})`) },
    { fill: "forwards", pseudoElement: "::before", ...options },
  )

export function Choices<Id extends string>({
  label,
  choices,
  chosen,
  touring,
  running,
  onChoose,
  onHalfway,
  onNext,
}: {
  label: string
  choices: Choice<Id>[]
  chosen: Id
  touring: boolean
  running: boolean
  onChoose: (id: Id) => void
  onHalfway?: () => void
  onNext?: () => void
}) {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const stay = choices.find((choice) => choice.id === chosen)?.stay ?? 0

  useEffect(() => {
    const button = root.current?.querySelector("[aria-pressed=true]")
    const text = root.current?.querySelector(".texts .shown")?.textContent
    if (!running || !button || !text) {
      return
    }

    const duration = Math.max(stay, 1500 + text.length * READING_TIME)
    const timer = sweep(button, ["0 100% 0 0", "0 0% 0 0"], { duration })
    const controller = new AbortController()
    let lastMove = -Infinity
    let passedHalf = false

    addEventListener(
      "pointermove",
      ({ pointerType, target }) => {
        const element = target as Element
        if (pointerType === "mouse" && element.closest?.(".choices, .demo")) {
          lastMove = performance.now()
        }
      },
      { passive: true, signal: controller.signal },
    )

    const watch = setInterval(() => {
      const busy = performance.now() - lastMove < PAUSE_AFTER_MOUSE
      if (busy || root.current?.querySelector(":focus-visible")) {
        timer.pause()
        return
      }

      if (timer.playState === "paused") {
        if (Number(timer.currentTime) < duration) {
          timer.play()
        } else {
          timer.finish()
        }
      }

      if (!passedHalf && Number(timer.currentTime) > duration / 2) {
        passedHalf = true
        onHalfway?.()
      }
    }, 120)

    timer.onfinish = () => {
      const leaving = sweep(button, ["0 0 0 0%", "0 0 0 100%"], {
        duration: 420,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      })
      leaving.onfinish = () => leaving.cancel()
      onNext?.()
    }

    return () => {
      timer.cancel()
      clearInterval(watch)
      controller.abort()
    }
  }, [running, chosen, stay, onHalfway, onNext])

  return (
    <div ref={root} className={clsx("choices", touring && "touring")}>
      <div className="options" role="group" aria-label={label}>
        {choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            aria-pressed={choice.id === chosen}
            aria-describedby={`${id}-${choice.id}`}
            onClick={() => onChoose(choice.id)}
          >
            {choice.name}
          </button>
        ))}
      </div>
      <div className="texts">
        {choices.map((choice) => (
          <p
            key={choice.id}
            id={`${id}-${choice.id}`}
            className={choice.id === chosen ? "shown" : undefined}
          >
            {choice.text}
          </p>
        ))}
      </div>
    </div>
  )
}
