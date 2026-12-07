"use client"

import { useCommon } from "@storyteller/intl"

import { cn } from "./cn.ts"
import * as icon from "./icons/index.ts"
import { TooltipButton } from "./tooltip-button.tsx"

export function ResetButton({
  onReset,
  tooltip,
  disabled = false,
  className,
}: {
  onReset: () => void
  tooltip?: string
  disabled?: boolean
  className?: string
}) {
  const c = useCommon()
  const label = tooltip ?? c.plain("actions.resetToDefaults")

  return (
    <TooltipButton
      variant="ghost"
      size="icon-xs"
      tooltip={label}
      aria-label={label}
      disabled={disabled}
      className={cn(
        "text-muted-foreground hover:text-foreground size-5 shrink-0",
        disabled && "invisible",
        className,
      )}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onReset()
      }}
    >
      <icon.Rotate2 className="size-3.5" />
    </TooltipButton>
  )
}
