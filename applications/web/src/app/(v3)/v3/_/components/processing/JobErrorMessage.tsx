"use client"

import { useCallback } from "react"

import { useTranslation } from "@storyteller/intl"

import { V3Link } from "@v3/_/components/v3-link"

import { type UUID } from "@/uuid"

export function useJobError() {
  const t = useTranslation("Processing.jobErrors")

  return useCallback(
    (error: string | null, bookUuid: UUID | null) => {
      if (error === "invalid_language") {
        return {
          message: t("invalidLanguage"),
          fixLabel: t("setLanguage"),
          fixHref: bookUuid ? `/books/${bookUuid}?edit=language` : null,
        }
      }
      return { message: error, fixLabel: null, fixHref: null }
    },
    [t],
  )
}

export function JobErrorMessage({
  error,
  bookUuid,
}: {
  error: string | null
  bookUuid: UUID | null
}) {
  const resolveJobError = useJobError()
  const { message, fixLabel, fixHref } = resolveJobError(error, bookUuid)
  if (!message) return null

  return (
    <>
      {message}
      {fixHref && fixLabel && (
        <>
          {" "}
          <V3Link
            href={fixHref}
            className="text-primary font-medium hover:underline"
          >
            {fixLabel}
          </V3Link>
        </>
      )}
    </>
  )
}
