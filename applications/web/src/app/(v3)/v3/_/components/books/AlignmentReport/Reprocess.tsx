"use client"

import { useTranslation } from "@storyteller/intl"
import { Button } from "@storyteller/web-ui/button"

import { ProcessingDropdown } from "@/app/(v3)/v3/_/components/books/BookDetails/ProcessingSection"
import { useProcessingRun } from "@/app/(v3)/v3/_/components/books/BookDetails/useProcessingRun"
import { type BookWithRelations } from "@/database/books"
import * as icon from "@/icons"

export function Reprocess({
  book,
  pending,
}: {
  book: BookWithRelations
  pending: number
}) {
  const t = useTranslation("Processing")
  const tr = useTranslation("AlignmentReport")
  const { start, dialog, positions, canProcessAny } = useProcessingRun([book])
  if (!canProcessAny) return null
  const sync = positions.find((position) => position.key === "sync")
  return (
    <div className="flex items-center gap-1">
      {pending > 0 && sync && !sync.disabled && (
        <Button
          size="xs"
          title={tr("pending.summary", { count: pending })}
          onClick={(event) => {
            start(sync.restart, { shiftKey: event.shiftKey })
          }}
        >
          <icon.Clock />
          {tr("pending.realign")}
        </Button>
      )}
      <ProcessingDropdown
        positions={positions}
        onSelect={start}
        triggerLabel={t("reprocess")}
        triggerIcon={<icon.Reload />}
        size="xs"
      />
      {dialog}
    </div>
  )
}
