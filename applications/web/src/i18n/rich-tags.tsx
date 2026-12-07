"use client"

import { Children, type ReactNode } from "react"

import { RichTagsProvider } from "@storyteller/intl"

import { FieldChip } from "@v3/_/components/field-chip"

function chunkText(chunks: ReactNode): string {
  return Children.toArray(chunks)
    .filter((chunk): chunk is string => typeof chunk === "string")
    .join("")
}

const richTags = {
  em: (chunks: ReactNode) => <em>{chunks}</em>,
  field: (chunks: ReactNode) => <FieldChip field={chunkText(chunks)} />,
}

export function AppRichTagsProvider({ children }: { children: ReactNode }) {
  return <RichTagsProvider richTags={richTags}>{children}</RichTagsProvider>
}
