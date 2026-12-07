"use client"

import { type Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { type Hotkey } from "@tanstack/react-hotkeys"
import { type VariantProps } from "class-variance-authority"

import { Button, type buttonVariants } from "./button.tsx"
import { KeyboardShortcut } from "./kbd.tsx"
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip.tsx"

type TooltipButtonProps = React.ComponentProps<typeof Button> &
  VariantProps<typeof buttonVariants> & {
    tooltip: React.ReactNode
    tooltipSide?: TooltipPrimitive.Positioner.Props["side"]
    tooltipAlign?: TooltipPrimitive.Positioner.Props["align"]
    "aria-label": string
    tooltipClassName?: string
    shortcut?: Hotkey[]
  }

export function TooltipButton({
  tooltip,
  tooltipSide,
  tooltipAlign,
  tooltipClassName,
  shortcut,
  ...buttonProps
}: TooltipButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button size="icon-sm" {...buttonProps} />} />
      <TooltipContent
        side={tooltipSide}
        align={tooltipAlign}
        className={tooltipClassName}
      >
        {tooltip}
        {shortcut && <KeyboardShortcut shortcut={shortcut} className="ml-2" />}
      </TooltipContent>
    </Tooltip>
  )
}
