"use client"

import { useState } from "react"

import { useCommon, useTranslation } from "@storyteller/intl"
import { Button } from "@storyteller/web-ui/button"
import {
  ConfirmDialog,
  useConfirmAction,
} from "@storyteller/web-ui/confirm-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@storyteller/web-ui/dropdown-menu"

import { ShelfEditor } from "@v3/_/components/shelves/ShelfEditor"

import { V3Link } from "@/app/(v3)/v3/_/components/v3-link"
import { type ShelfWithBooks } from "@/database/shelves"
import { useReadOnly } from "@/hooks/useReadOnly"
import * as icon from "@/icons"
import { useDeleteUserShelfMutation } from "@/store/api"

export function ShelfActionsMenu({
  shelf,
  allEntitiesPageHref,
  onDeleted,
}: {
  shelf: ShelfWithBooks | undefined
  allEntitiesPageHref?:
    | {
        label: string
        href: string
      }
    | undefined
  onDeleted?: (() => void) | undefined
}) {
  const tEntity = useTranslation("EntityActions")
  const c = useCommon()
  const readOnly = useReadOnly()

  const [editorOpen, setEditorOpen] = useState(false)
  const [deleteShelf] = useDeleteUserShelfMutation()

  const deleteAction = useConfirmAction({
    onConfirm: async () => {
      if (!shelf) return
      await deleteShelf({ uuid: shelf.uuid }).unwrap()
      onDeleted?.()
    },
    title: tEntity("deleteTitle", {
      count: 1,
      entity: tEntity("entityTypes.shelf", { count: 1 }),
    }),
    description: tEntity("deleteDescription"),
    confirmLabel: c("actions.delete"),
    variant: "destructive",
  })

  if (!shelf || (readOnly && !allEntitiesPageHref)) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm">
              <icon.DotsVertical className="h-4 w-4" />
            </Button>
          }
        />

        <DropdownMenuContent align="end" className="min-w-40">
          {allEntitiesPageHref && (
            <DropdownMenuItem
              render={
                <V3Link href={allEntitiesPageHref.href}>
                  <icon.ArrowRight className="mr-2 h-4 w-4" />
                  {allEntitiesPageHref.label}
                </V3Link>
              }
            />
          )}
          {!readOnly && (
            <>
              <DropdownMenuItem
                onClick={() => {
                  setEditorOpen(true)
                }}
              >
                <icon.Edit className="mr-2 h-4 w-4" />
                {c("actions.edit")}
              </DropdownMenuItem>

              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={(event) => {
                  deleteAction.confirm(event)
                }}
                className="text-destructive focus:text-destructive"
              >
                <icon.Trash className="mr-2 h-4 w-4" />
                {c("actions.delete")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ShelfEditor
        open={editorOpen}
        onOpenChange={setEditorOpen}
        shelf={shelf}
      />

      <ConfirmDialog {...deleteAction.dialogProps} />
    </>
  )
}
