"use client"

import {
  NextIntlClientProvider,
  useLocale,
  useMessages,
  useTimeZone,
} from "next-intl"
import { parseAsString, useQueryState } from "nuqs"
import { useMemo } from "react"

import { AlignmentReviewer } from "@storyteller/alignment-reviewer"
import { useTranslation } from "@storyteller/intl"

import { V3Link } from "@v3/_/components/v3-link"
import { useFormatDuration } from "@v3/_/lib/formatters"

import { type ReportJob } from "@/alignmentReportView"
import { usePermission } from "@/hooks/usePermission"
import { AppRichTagsProvider } from "@/i18n/rich-tags"
import { api, useGetBookQuery } from "@/store/api"
import { useAppDispatch, useAppSelector } from "@/store/appState"
import {
  selectShowPreviousAlignmentReport,
  uiSettingsSlice,
} from "@/store/slices/uiSettingsSlice"
import type { UUID } from "@/uuid"

import { Reprocess } from "./Reprocess"
import { createStorytellerHost } from "./storytellerHost"

function engineLabel(config: ReportJob["config"]): string | null {
  if (!config) return null
  const parts =
    config.aligner === "ctc"
      ? [config.ctcEngine, config.ctcModel]
      : [config.transcriptionEngine, config.whisperModel]
  const label = parts.filter(Boolean).join(" ")
  return label || null
}

export function AlignmentReportContent({
  uuid,
  compact = false,
  onClose,
  onBack,
  embedded = false,
}: {
  uuid: UUID
  compact?: boolean
  onClose?: () => void
  onBack?: () => void
  embedded?: boolean
}) {
  const [reportUuid, setReportUuid] = useQueryState("reportUuid", parseAsString)
  const [chapter, setChapter] = useQueryState("chapter", parseAsString)
  const t = useTranslation("AlignmentReport")
  const formatDuration = useFormatDuration()
  const locale = useLocale()
  const messages = useMessages()
  const timeZone = useTimeZone()
  const dispatch = useAppDispatch()
  const showPrevious = useAppSelector(selectShowPreviousAlignmentReport)
  const canProcess = usePermission("bookProcess")
  const { data: book } = useGetBookQuery({ uuid })
  const hasOriginalAudio = !!book?.audiobook && !book.audiobook.missing

  const host = useMemo(
    () =>
      createStorytellerHost({
        bookUuid: uuid,
        hasOriginalAudio,
        describeJob: (job) =>
          [
            engineLabel(job?.config ?? null),
            job?.config?.language ?? null,
            job?.runSeconds
              ? t("job.took", { duration: formatDuration(job.runSeconds) })
              : null,
          ]
            .filter((part): part is string => part !== null)
            .join(" · ") || null,
        onDecisionsSaved: () => {
          dispatch(
            api.util.invalidateTags([
              { type: "BookAlignmentReport", id: uuid },
              "Books",
            ]),
          )
        },
      }),
    [uuid, hasOriginalAudio, t, formatDuration, dispatch],
  )

  return (
    <AlignmentReviewer
      {...host}
      bookKey={uuid}
      bookTitle={book?.title ?? null}
      locale={locale}
      reportId={reportUuid}
      onReportIdChange={(next) => void setReportUuid(next)}
      showPrevious={showPrevious}
      onShowPreviousChange={(value) => {
        dispatch(uiSettingsSlice.actions.setShowPreviousAlignmentReport(value))
      }}
      chapterHref={chapter}
      onChapterHrefChange={(next) => void setChapter(next)}
      linkComponent={V3Link}
      fullPageHref={`/books/${uuid}?report=true`}
      actions={
        book && canProcess
          ? (summary) => (
              <AppRichTagsProvider>
                <NextIntlClientProvider
                  locale={locale}
                  messages={messages}
                  timeZone={timeZone}
                >
                  <Reprocess book={book} pending={summary.pending} />
                </NextIntlClientProvider>
              </AppRichTagsProvider>
            )
          : undefined
      }
      compact={compact}
      embedded={embedded}
      {...(onClose && { onClose })}
      {...(onBack && { onBack })}
    />
  )
}
