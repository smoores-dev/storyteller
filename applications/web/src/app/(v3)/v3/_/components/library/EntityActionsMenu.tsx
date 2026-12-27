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

import { EntityEditDialog } from "@v3/_/components/library/EntityEditDialog"
import {
  type FacetValue,
  type LibraryEntityType,
} from "@v3/_/components/library/library-sections"
import { useDeleteEntity } from "@v3/_/hooks/use-delete-entity"
import { usePinShelf } from "@v3/_/hooks/use-pin-shelf"

import { V3Link } from "@/app/(v3)/v3/_/components/v3-link"
import { isWellKnownStatus } from "@/database/statusKinds"
import { useReadOnly } from "@/hooks/useReadOnly"
import * as icon from "@/icons"
import { type ShelfFilterNode } from "@/shelves"
import { type UUID } from "@/uuid"

export function EntityActionsMenu({
  entityType,
  item,
  toShelfFilter,
  isItemLocked,
  onDeleted,
  allEntitiesPageHref,
}: {
  entityType?: LibraryEntityType | undefined
  item: FacetValue | null
  toShelfFilter?: ((itemKey: string) => ShelfFilterNode) | undefined
  isItemLocked?: ((item: FacetValue) => boolean) | undefined
  onDeleted?: (() => void) | undefined
  allEntitiesPageHref?:
    | {
        label: string
        href: string
      }
    | undefined
}) {
  const t = useTranslation("LibraryPage")
  const tEntity = useTranslation("EntityActions")
  const c = useCommon()

  const { pinShelf, isPinning } = usePinShelf()
  const readOnly = useReadOnly()
  const canPin = !!toShelfFilter && !readOnly

  const [editDialogOpen, setEditDialogOpen] = useState(false)

  const deleteEntity = useDeleteEntity(entityType)

  const deleteAction = useConfirmAction({
    onConfirm: async () => {
      if (!item) return
      await deleteEntity(item.key as UUID)
      onDeleted?.()
    },
    title: tEntity("deleteTitle", {
      count: 1,
      entity: entityType
        ? tEntity(`entityTypes.${entityType}` as "entityTypes.tag", {
            count: 1,
          })
        : "",
    }),
    description: tEntity("deleteDescription"),
    confirmLabel: c("actions.delete"),
    variant: "destructive",
  })

  if (!item || (!entityType && !canPin)) return null
  if (readOnly && !allEntitiesPageHref) return null

  const isCoreStatus =
    entityType === "status" && !!item.kind && isWellKnownStatus(item.kind)
  const isLocked = readOnly || (isItemLocked?.(item) ?? false)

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
          {entityType && !isLocked && (
            <DropdownMenuItem
              onClick={() => {
                setEditDialogOpen(true)
              }}
            >
              <icon.Edit className="mr-2 h-4 w-4" />
              {c("actions.edit")}
            </DropdownMenuItem>
          )}

          {canPin && (
            <DropdownMenuItem
              disabled={isPinning}
              onClick={() => {
                void pinShelf(item.name, toShelfFilter(item.key))
              }}
            >
              <icon.BookmarkPlus className="mr-2 h-4 w-4" />
              {t("pinAsShelf")}
            </DropdownMenuItem>
          )}

          {entityType && !isCoreStatus && !isLocked && (
            <>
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

      {entityType && (
        <EntityEditDialog
          entityType={entityType}
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          item={item}
        />
      )}

      <ConfirmDialog {...deleteAction.dialogProps} />
    </>
  )
}
