"use client"

import { useEffect, useState } from "react"

import { useCommon, useTranslation } from "@storyteller/intl"
import { Button } from "@storyteller/web-ui/button"
import { Checkbox } from "@storyteller/web-ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@storyteller/web-ui/dialog"
import { Label } from "@storyteller/web-ui/label"

import { getReferencePathsAction } from "@/actions/getReferencePathsAction"
import { type BookWithRelations } from "@/database/books"

export function DeleteBooksDialog({
  open,
  onOpenChange,
  books,
  onConfirm,
  isLoading = false,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  books: BookWithRelations[]
  onConfirm: (preventReImport: boolean) => void | Promise<void>
  isLoading?: boolean
}) {
  const t = useTranslation("BookActions")
  const c = useCommon()
  const [preventReImport, setPreventReImport] = useState(false)
  const [referencePaths, setReferencePaths] = useState<string[]>([])

  const count = books.length

  useEffect(() => {
    if (!open) return

    setPreventReImport(false)

    const candidatePaths = books.flatMap((book) =>
      [
        book.ebook?.filepath,
        book.audiobook?.filepath,
        book.readaloud?.filepath,
      ].filter((p): p is string => Boolean(p)),
    )

    void getReferencePathsAction(candidatePaths).then(setReferencePaths)
  }, [open, books])

  const firstBook = books[0]
  const author = firstBook?.authors[0]?.name ?? ""

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("deleteTitle", { count })}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <p className="text-sm">
            {count === 1 && firstBook
              ? t.rich(author ? "deleteConfirmByAuthor" : "deleteConfirm", {
                  title: firstBook.title,
                  author,
                  strong: (chunks) => <strong>{chunks}</strong>,
                })
              : t.rich("deleteConfirmMany", {
                  count,
                  strong: (chunks) => <strong>{chunks}</strong>,
                })}
          </p>

          <p className="text-muted-foreground text-sm">
            {t("deleteDescription")} {t("deleteKeepsReferences")}
          </p>

          {referencePaths.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium">{t("deleteRemainingFiles")}</p>
              <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto">
                {referencePaths.map((path) => (
                  <li key={path}>
                    <code className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs break-all">
                      {path}
                    </code>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Label className="flex items-center gap-2 text-sm font-normal">
            <Checkbox
              checked={preventReImport}
              onCheckedChange={(checked) => {
                setPreventReImport(checked)
              }}
            />
            {t("deletePreventReimport", { count })}
          </Label>
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => {
              onOpenChange(false)
            }}
            disabled={isLoading}
          >
            {c("actions.cancel")}
          </Button>
          <Button
            variant="destructive"
            onClick={() => void onConfirm(preventReImport)}
            disabled={isLoading}
          >
            {isLoading ? "..." : c("actions.delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
