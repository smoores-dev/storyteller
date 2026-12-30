"use client"

import { type ButtonProps } from "@base-ui/react"
import { useHotkey } from "@tanstack/react-hotkeys"
import { useState } from "react"
import { toast } from "sonner"

import { useTranslation } from "@storyteller/intl"
import {
  FilterableMenu,
  FilterableMenuContent,
  FilterableMenuItem,
  FilterableMenuTrigger,
} from "@storyteller/web-ui/filterable-menu"
import { TooltipButton } from "@storyteller/web-ui/tooltip-button"

import { apiErrorMessage } from "@v3/_/lib/api-error"

import { useBookInSidePanel } from "@/app/(v3)/v3/_/hooks/use-open-book"
import * as icon from "@/icons"
import { isTauriApp } from "@/isTauriApp"
import { bookDialogExtensions } from "@/uploadFileTypes"
import { type UUID } from "@/uuid"

import { ImportBookDialog } from "./books/ImportBookDialog"
import { useOpenBookUpload } from "./books/UploadBookProvider"
import { ImportFailures, useImportBook } from "./books/useImportBook"
import { openTauriFileDialog } from "./files/ServerFileBrowser"

const BOOK_FILTERS = [{ name: "Books", extensions: bookDialogExtensions }]

export function useImportBookPaths() {
  const { setSelectedBookUuid } = useBookInSidePanel()
  const t = useTranslation("ImportFromServerDialog")
  const { importBook, epub2Dialog } = useImportBook()

  async function importBookPaths(paths: string[], collection?: UUID) {
    try {
      const book = await importBook({
        paths,
        collection,
        importMode: "reference",
      })
      if (!book) {
        return
      }

      void setSelectedBookUuid(book.uuid)

      if (book.importFailures.length > 0) {
        toast.warning(t.plain("importFailures"), {
          description: <ImportFailures failures={book.importFailures} />,
        })
      }
    } catch (error) {
      toast.error(apiErrorMessage(error) ?? t.plain("errorGeneric"))
    }
  }

  return { importBookPaths, epub2Dialog }
}

export function useAddBook() {
  const t = useTranslation("BooksPage")

  const openBookUpload = useOpenBookUpload()
  const { importBookPaths, epub2Dialog } = useImportBookPaths()
  const [importOpen, setImportOpen] = useState(false)

  async function handleTauriImport() {
    const result = await openTauriFileDialog({
      multiple: true,
      filters: BOOK_FILTERS,
    })

    if (!result) return

    const paths = Array.isArray(result) ? result : [result]
    if (paths.length === 0) return

    await importBookPaths(paths)
  }

  const menuItems = !isTauriApp() ? (
    <>
      <FilterableMenuItem
        icon={<icon.FileUpload className="size-4" />}
        textValue={t.plain("uploadBook")}
        onSelect={() => {
          openBookUpload()
        }}
      >
        {t("uploadBook")}
      </FilterableMenuItem>

      <FilterableMenuItem
        icon={<icon.FileImport className="size-4" />}
        textValue={t.plain("importBook")}
        onSelect={() => {
          setImportOpen(true)
        }}
      >
        {t("importBook")}
      </FilterableMenuItem>
    </>
  ) : (
    <FilterableMenuItem
      icon={<icon.FileImport className="size-4" />}
      textValue={t.plain("importBook")}
      onSelect={() => {
        void handleTauriImport()
      }}
    >
      {t("importBook")}
    </FilterableMenuItem>
  )

  const dialogs = (
    <>
      <ImportBookDialog open={importOpen} onOpenChange={setImportOpen} />
      {epub2Dialog}
    </>
  )

  return { menuItems, dialogs }
}

export function AddBookButton(props: ButtonProps) {
  const t = useTranslation("BooksPage")

  const [open, setOpen] = useState(false)
  useHotkey("Shift+A", () => {
    setOpen((prev) => !prev)
  })

  const { menuItems, dialogs } = useAddBook()

  return (
    <>
      <FilterableMenu open={open} onOpenChange={setOpen}>
        <FilterableMenuTrigger
          render={
            <TooltipButton
              variant="ghost"
              size="sm"
              {...props}
              tooltip={t("addBook")}
              aria-label={t("addBook")}
              shortcut={["Shift+A"]}
            >
              <icon.Add className="size-4" />
            </TooltipButton>
          }
        />
        <FilterableMenuContent searchable={false}>
          {menuItems}
        </FilterableMenuContent>
      </FilterableMenu>

      {dialogs}
    </>
  )
}
