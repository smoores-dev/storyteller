"use client"

import { Button } from "@storyteller/web-ui/button"
import * as icon from "@storyteller/web-ui/icons"

import { cn } from "../cn.ts"

import { usePlayer } from "./PlayerContext.tsx"
import { type Clip, clipKey } from "./clip.ts"

export function PlayButton({
  clip,
  className,
}: {
  clip: Clip
  className?: string
}) {
  const { clip: current, playing, play } = usePlayer()
  const isCurrent = current !== null && clipKey(current) === clipKey(clip)
  const isPlaying = isCurrent && playing

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={isPlaying ? `Pause ${clip.label}` : `Play ${clip.label}`}
      aria-pressed={isCurrent}
      className={cn(isCurrent && "text-primary", className)}
      onClick={() => {
        play(clip)
      }}
    >
      {isPlaying ? <icon.PlayerPause /> : <icon.PlayerPlay />}
    </Button>
  )
}
