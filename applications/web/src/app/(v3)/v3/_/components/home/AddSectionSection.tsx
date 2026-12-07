"use client"

import { useTranslation } from "@storyteller/intl"
import { Button } from "@storyteller/web-ui/button"

import { ShelfManager } from "@v3/_/components/shelves"

import * as icon from "@/icons"

export function AddSectionSection() {
  const t = useTranslation("HomePage")

  return (
    <ShelfManager
      trigger={
        <Button
          variant="outline"
          className="text-muted-foreground w-full border-dashed"
        >
          <icon.Add className="mr-2 size-4" />
          {t("addSection.label")}
        </Button>
      }
    />
  )
}
