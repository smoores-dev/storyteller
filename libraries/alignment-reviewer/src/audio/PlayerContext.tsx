"use client"

import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"

import { useReviewer } from "../ReviewerContext.tsx"
import { type ReportEnvelope } from "../types.ts"

import {
  type Player,
  type PlayerSnapshot,
  createPlayer,
  emptySnapshot,
} from "./player.ts"

const PlayerContext = createContext<Player | null>(null)

export function PlayerProvider({
  report,
  children,
}: {
  report: ReportEnvelope | undefined
  children: ReactNode
}) {
  const { resolveAudio } = useReviewer()
  const latest = useRef({ resolveAudio, report })

  useLayoutEffect(() => {
    latest.current = { resolveAudio, report }
  })

  const [player] = useState(() =>
    createPlayer((clip) => {
      const current = latest.current
      if (!current.report) return Promise.resolve(null)
      return current.resolveAudio(
        {
          track: clip.track,
          start: clip.start ?? 0,
          ...(clip.end !== undefined && { end: clip.end }),
        },
        current.report,
      )
    }),
  )

  useEffect(() => {
    return () => {
      player.destroy()
    }
  }, [player])

  return <PlayerContext value={player}>{children}</PlayerContext>
}

export function usePlayerControls(): Player {
  const player = useContext(PlayerContext)
  if (!player) {
    throw new Error("usePlayerControls must be used inside a PlayerProvider")
  }
  return player
}

export function usePlayerSelector<T>(select: (state: PlayerSnapshot) => T): T {
  const player = usePlayerControls()
  return useSyncExternalStore(
    player.subscribe,
    () => select(player.getSnapshot()),
    () => select(emptySnapshot),
  )
}

export function usePlayer() {
  const player = usePlayerControls()
  const state = usePlayerSelector((current) => current)

  return {
    ...state,
    play: player.play,
    playAll: player.playAll,
    toggle: player.toggle,
    seek: player.seek,
    skip: player.skip,
    wholeFile: player.wholeFile,
    stop: player.stop,
    setRate: player.setRate,
  }
}
