"use client"

import { useState } from "react"

import { useCommon, useTranslation } from "@storyteller/intl"

import {
  ImportFailures,
  useImportBook,
} from "@v3/_/components/books/useImportBook"
import { ImportFromServerDialog } from "@v3/_/components/files/ImportFromServerDialog"
import { apiErrorMessage } from "@v3/_/lib/api-error"

import { type DirectoryFileEntry } from "@/actions/listDirectoryAction"
import { type FailedFile } from "@/assets/library/scanner/scanReport"
import { type ImportMode } from "@/database/settingsTypes"
import { type UUID } from "@/uuid"

export function ImportBookDialog({
  open,
  onOpenChange,
  collection,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  collection?: UUID
}) {
  const t = useTranslation("ImportFromServerDialog")
  const c = useCommon()
  const { importBook, isImporting, epub2Dialog } = useImportBook()
  const [selectedEntries, setSelectedEntries] = useState<DirectoryFileEntry[]>(
    [],
  )
  const [failures, setFailures] = useState<FailedFile[]>([])
  const [error, setError] = useState<string | null>(null)

  function clearOutcome() {
    setFailures([])
    setError(null)
  }

  async function handleSubmit(paths: string[], importMode: ImportMode) {
    clearOutcome()

    try {
      const book = await importBook({ paths, collection, importMode })
      if (!book) {
        return
      }

      setSelectedEntries([])
      setFailures(book.importFailures)

      if (book.importFailures.length === 0) {
        onOpenChange(false)
      }
    } catch (e) {
      setError(apiErrorMessage(e) ?? t.plain("errorGeneric"))
    }
  }

  return (
    <ImportFromServerDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          clearOutcome()
        }

        onOpenChange(next)
      }}
      title={t("importBooksTitle")}
      description={t("importBooksDescription")}
      multiple
      selectedEntries={selectedEntries}
      onSelectedEntriesChange={(entries) => {
        clearOutcome()
        setSelectedEntries(entries)
      }}
      onSubmit={(paths, importMode) => void handleSubmit(paths, importMode)}
      isSubmitting={isImporting}
      submitLabel={c.plain("actions.import")}
      showMetadataMode={false}
      warnings={
        <>
          {failures.length > 0 && (
            <div className="text-destructive flex flex-col gap-1 text-xs">
              <p>{t("importFailures")}</p>
              <ImportFailures failures={failures} />
            </div>
          )}
          {epub2Dialog}
        </>
      }
      error={error}
      labels={{
        importMode: t("importMode"),
        importModeReference: c.plain("importMode.reference"),
        importModeCopy: c.plain("importMode.copy"),
        importModeMove: c.plain("importMode.move"),
        importModeHardlink: t("importModeHardlink"),
        metadataBehavior: t("metadataBehavior"),
        metadataMerge: c.plain("metadataBehavior.merge"),
        metadataSkip: c.plain("metadataBehavior.keep"),
        metadataOverwrite: c.plain("metadataBehavior.overwrite"),
        selected: t("selected"),
        cancel: c.plain(
          failures.length > 0 ? "actions.close" : "actions.cancel",
        ),
      }}
    />
  )
}
