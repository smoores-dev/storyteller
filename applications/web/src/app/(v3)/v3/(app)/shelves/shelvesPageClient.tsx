"use client"

import { useTranslation } from "@storyteller/intl"

import { LibraryPage } from "@v3/_/components/library/LibraryPage"
import { librarySections } from "@v3/_/components/library/library-sections"

export function ShelvesPageClient(props?: { initialShelfUuid?: string }) {
  const t = useTranslation("LibraryPage")

  return (
    <LibraryPage
      title={t("Shelves.plain")}
      section={librarySections.shelves}
      noneLabel={t("allItems")}
      {...(props?.initialShelfUuid && {
        initialSelectedItem: props.initialShelfUuid,
      })}
    />
  )
}
