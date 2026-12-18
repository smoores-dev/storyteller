import { parseAsStringLiteral, useQueryState } from "nuqs"
import { type RefObject, useEffect } from "react"
import { type FieldPath } from "react-hook-form"

import { type BookFormValues } from "@/app/(v3)/v3/_/components/books/BookDetails/schema.ts"
import { useInlineField } from "@/app/(v3)/v3/_/components/books/BookDetails/use-inline-field.ts"

export function useBookEditTarget(
  field: FieldPath<BookFormValues>,
  displayRef: RefObject<HTMLButtonElement | null>,
) {
  const { canEdit, active, beginEdit } = useInlineField(field)
  const [editRequest, setEditRequest] = useQueryState(
    "edit",
    parseAsStringLiteral([field]),
  )

  useEffect(() => {
    if (editRequest !== field || !canEdit || active) return
    displayRef.current?.scrollIntoView({ block: "center" })
    beginEdit(displayRef.current)
    void setEditRequest(null)
  }, [
    editRequest,
    canEdit,
    active,
    beginEdit,
    setEditRequest,
    displayRef,
    field,
  ])
}
