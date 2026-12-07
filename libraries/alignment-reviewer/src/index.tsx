"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { type Messages } from "use-intl"

import { IntlProvider } from "@storyteller/intl"
import { PortalContainerProvider } from "@storyteller/web-ui/portal-container"

import { AlignmentReportContent } from "./AlignmentReportContent.tsx"
import { ReviewerProvider } from "./ReviewerContext.tsx"
import { PlayerProvider } from "./audio/PlayerContext.tsx"
import { cn } from "./cn.ts"
import { reviewerMessages } from "./messages.ts"
import { useReport, useReportView } from "./queries.ts"
import { type AlignmentReviewerProps } from "./types.ts"
import { useColorScheme } from "./useColorScheme.ts"
import { useControllableState } from "./useControllableState.ts"
import { useStoredState } from "./useStoredState.ts"

export {
  type GnpHost,
  type GnpHostOptions,
  createGnpHost,
} from "./adapters/gnp.ts"
export {
  type ReadZipEntry,
  type ZipSource,
  createZipReader,
} from "./adapters/zip.ts"
export { type MessageOverrides, type ReviewerMessages } from "./messages.ts"
export { type PreviousReport } from "./schema/alignmentReport.ts"
export {
  type ReportTone,
  TONE_BADGE,
  TONE_TEXT,
  audioPercentTone,
  percentTone,
} from "./shared.ts"
export { type Theme } from "./useColorScheme.ts"
export { type ManifestLike } from "@storyteller/alignment-reports/view"
export {
  type Actions,
  type AlignmentReviewerProps,
  type AudioRef,
  type GuidedNavigation,
  type LinkComponent,
  type Publication,
  type ReportEnvelope,
  type ResolvedAudio,
  type ReviewerFetchers,
} from "./types.ts"

const DEFAULT_STORAGE_KEY_PREFIX = "alignment-reviewer"

export function AlignmentReviewer(props: AlignmentReviewerProps) {
  const [client] = useState(() => props.queryClient ?? new QueryClient())
  const storageKeyPrefix =
    props.storageKeyPrefix === undefined
      ? DEFAULT_STORAGE_KEY_PREFIX
      : props.storageKeyPrefix

  const locale = props.locale ?? "en"
  const messages = useMemo(
    () => reviewerMessages(locale, props.messages),
    [locale, props.messages],
  )
  const colorScheme = useColorScheme(props.theme)
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(
    null,
  )

  return (
    <div className={cn("st-alignment-reviewer", colorScheme, props.className)}>
      <IntlProvider
        locale={locale}
        messages={messages as Messages}
        richTags={{}}
      >
        <PortalContainerProvider value={portalContainer}>
          <QueryClientProvider client={client}>
            <ReviewerProvider value={{ ...props, storageKeyPrefix }}>
              <Reviewer {...props} />
            </ReviewerProvider>
          </QueryClientProvider>
        </PortalContainerProvider>
      </IntlProvider>
      <div ref={setPortalContainer} />
    </div>
  )
}

function parseFlag(raw: string): "0" | "1" | null {
  return raw === "0" || raw === "1" ? raw : null
}

function Reviewer({
  bookTitle,
  reportId: controlledReportId,
  onReportIdChange,
  showPrevious: controlledShowPrevious,
  onShowPreviousChange,
  chapterHref: controlledChapterHref,
  onChapterHrefChange,
  linkComponent,
  fullPageHref,
  actions,
  audioNote,
  compact,
  embedded,
  onClose,
  onBack,
}: AlignmentReviewerProps) {
  const [reportId, setReportId] = useControllableState(
    controlledReportId,
    onReportIdChange,
    null,
  )
  const [chapterHref, setChapterHref] = useControllableState(
    controlledChapterHref,
    onChapterHrefChange,
    null,
  )
  const [storedShowPrevious, storeShowPrevious] = useStoredState(
    "show-previous",
    parseFlag,
    "1",
  )
  const showPrevious = controlledShowPrevious ?? storedShowPrevious === "1"
  const report = useReport(reportId)
  const reportState = useReportView(reportId, bookTitle ?? null)

  return (
    <PlayerProvider report={report.data}>
      <AlignmentReportContent
        reportState={reportState}
        onOpenReport={setReportId}
        showPrevious={showPrevious}
        onShowPrevious={(value) => {
          storeShowPrevious(value ? "1" : "0")
          onShowPreviousChange?.(value)
        }}
        openHref={chapterHref}
        onOpenHrefChange={setChapterHref}
        linkComponent={linkComponent}
        fullPageHref={fullPageHref}
        compact={compact}
        embedded={embedded}
        onClose={onClose}
        onBack={onBack}
        actions={actions}
        audioNote={audioNote}
      />
    </PlayerProvider>
  )
}
