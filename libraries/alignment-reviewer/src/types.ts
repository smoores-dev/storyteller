import { type QueryClient } from "@tanstack/react-query"
import { type ComponentType, type ReactNode } from "react"

import {
  type AlignmentDecisions,
  type ReportV4,
} from "@storyteller/alignment-reports"
import { type ChapterAudio } from "@storyteller/alignment-reports/chapter-audio"
import { type ManifestLike } from "@storyteller/alignment-reports/view"
import { type LocaleCode } from "@storyteller/intl"

import { type MessageOverrides } from "./messages.ts"
import {
  type AlignmentReportSummary,
  type PreviousReport,
} from "./schema/alignmentReport.ts"
import { type Theme } from "./useColorScheme.ts"

export type Publication = "ebook" | "readaloud"

export type ReportEnvelope = {
  id: string
  createdAt: string
  description?: string | null
  latest: boolean
  report: ReportV4
  previousId?: string | null
}

export type AudioRef = { track: string; start: number; end?: number }

export type ResolvedAudio = { url: string; offset: number }

export type GuidedNavigation = { document: unknown; source?: string }

export type ReviewerFetchers = {
  fetchReport: (reportId: string | null) => Promise<ReportEnvelope>
  fetchPreviousReport?: (reportId: string) => Promise<PreviousReport | null>
  fetchEbookManifest?: () => Promise<ManifestLike>
  fetchDecisions?: () => Promise<AlignmentDecisions | null>
  saveDecisions?: (decisions: AlignmentDecisions) => Promise<AlignmentDecisions>
  fetchPublicationResource: (
    publication: Publication,
    href: string,
  ) => Promise<Blob | string>
  fetchGuidedNavigation?: (textHref: string) => Promise<GuidedNavigation | null>
  fetchChapterAudio?: (textHref: string) => Promise<ChapterAudio | null>
  resolveAudio: (
    ref: AudioRef,
    report: ReportEnvelope,
  ) => Promise<ResolvedAudio | null>
}

export type LinkComponent =
  | ComponentType<{ href: string; className?: string; children: ReactNode }>
  | "a"

export type Actions =
  | ReactNode
  | ((summary: AlignmentReportSummary) => ReactNode)

export type AlignmentReviewerProps = ReviewerFetchers & {
  bookKey: string
  bookTitle?: string | null
  queryClient?: QueryClient
  locale?: LocaleCode
  messages?: MessageOverrides
  theme?: Theme
  className?: string
  storageKeyPrefix?: string | null
  reportId?: string | null
  onReportIdChange?: (reportId: string | null) => void
  showPrevious?: boolean
  onShowPreviousChange?: (showPrevious: boolean) => void
  chapterHref?: string | null
  onChapterHrefChange?: (href: string | null) => void
  linkComponent?: LinkComponent
  fullPageHref?: string
  actions?: Actions
  audioNote?: ReactNode
  compact?: boolean
  embedded?: boolean
  onClose?: () => void
  onBack?: () => void
}
