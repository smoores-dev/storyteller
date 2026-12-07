"use client"

import { useTranslation } from "@storyteller/intl"

import { AddBookButton } from "@v3/_/components/AddBookButton"
import { BookListPage } from "@v3/_/components/books/BookListPage"

import { type UserPermissionSet } from "@/database/users"

export default function BookPage({
  permissions: _permissions,
}: {
  permissions: UserPermissionSet
}) {
  const t = useTranslation("BooksPage")

  return (
    <BookListPage
      source={{ kind: "books" }}
      breadcrumbs={[
        {
          render: (
            <h1 className="font-heading text-foreground truncate text-lg font-normal md:text-xl">
              {t("title")}
            </h1>
          ),
        },
      ]}
      headerActions={<AddBookButton />}
      emptyFilteredSubMessage="Try adjusting your search or filters"
    />
  )
}
