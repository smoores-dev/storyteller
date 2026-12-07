"use client"

import { type ReactNode } from "react"

import { useTranslation } from "@storyteller/intl"

import { cn } from "./cn.ts"
import * as icon from "./icons/index.ts"
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip.tsx"

export function InfoTip({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const t = useTranslation("Labels")

  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={t.plain("moreInfo")}
        render={
          <button
            type="button"
            className={cn(
              "text-muted-foreground hover:text-foreground inline-flex shrink-0 cursor-help items-center rounded-full align-middle",
              className,
            )}
          />
        }
      >
        <icon.InfoCircle className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-left font-normal">
        {children}
      </TooltipContent>
    </Tooltip>
  )
}
