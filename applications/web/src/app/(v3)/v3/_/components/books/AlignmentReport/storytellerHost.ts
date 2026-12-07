import { type AlignmentDecisions } from "@storyteller/alignment-reports"
import { type ChapterAudio } from "@storyteller/alignment-reports/chapter-audio"
import {
  type ManifestLike,
  type PreviousReport,
  type ReportEnvelope,
  type ReviewerFetchers,
} from "@storyteller/alignment-reviewer"

import {
  type AlignmentReportEnvelope,
  type PreviousReport as StoredPreviousReport,
  type ReportJob,
  audioHrefs,
} from "@/alignmentReportView"
import type { UUID } from "@/uuid"

export type StorytellerHostOptions = {
  bookUuid: UUID
  hasOriginalAudio: boolean
  describeJob: (job: ReportJob | null) => string | null
  onDecisionsSaved?: () => void
}

function encodePath(href: string) {
  return href.split("/").map(encodeURIComponent).join("/")
}

async function request(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: "no-cache", ...init })
  if (!response.ok) {
    throw new Error(
      `${init?.method ?? "GET"} ${url} failed with ${response.status}`,
    )
  }
  return response
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await request(url, init)
  return (await response.json()) as T
}

function withReportUuid(url: string, reportId: string | null) {
  return reportId ? `${url}?reportUuid=${encodeURIComponent(reportId)}` : url
}

export function createStorytellerHost({
  bookUuid,
  hasOriginalAudio,
  describeJob,
  onDecisionsSaved,
}: StorytellerHostOptions): ReviewerFetchers {
  const api = `/api/v2/books/${bookUuid}`
  let readingManifest: Promise<ManifestLike> | null = null

  const fetchReadingManifest = () => {
    readingManifest ??= requestJson<ManifestLike>(
      `${api}/read/manifest.json`,
    ).catch((error: unknown) => {
      readingManifest = null
      throw error
    })
    return readingManifest
  }

  return {
    fetchReport: async (reportId): Promise<ReportEnvelope> => {
      const envelope = await requestJson<AlignmentReportEnvelope>(
        withReportUuid(`${api}/alignment-report/raw`, reportId),
      )
      return {
        id: envelope.reportUuid,
        createdAt: envelope.createdAt,
        description: describeJob(envelope.job),
        latest: envelope.latest,
        previousId: envelope.previousUuid,
        report: envelope.report,
      }
    },

    fetchPreviousReport: async (reportId): Promise<PreviousReport | null> => {
      const previous = await requestJson<StoredPreviousReport | null>(
        withReportUuid(`${api}/alignment-report/previous`, reportId),
      )
      if (!previous) return null
      const { reportUuid, job, ...summary } = previous
      return { ...summary, reportId: reportUuid, description: describeJob(job) }
    },

    fetchEbookManifest: fetchReadingManifest,

    fetchDecisions: () =>
      requestJson<AlignmentDecisions>(`${api}/alignment-decisions`),

    saveDecisions: async (decisions) => {
      const saved = await requestJson<AlignmentDecisions>(
        `${api}/alignment-decisions`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(decisions),
        },
      )
      onDecisionsSaved?.()
      return saved
    },

    fetchPublicationResource: async (_publication, href) => {
      const response = await request(`${api}/read/${encodePath(href)}`)
      return response.blob()
    },

    fetchGuidedNavigation: async (textHref) => {
      const [document, source] = await Promise.all([
        requestJson<unknown>(
          `${api}/read/~readium/guided-navigation.json?ref=${encodePath(textHref)}`,
        ),
        request(
          `${api}/debug/media-overlay?href=${encodeURIComponent(textHref)}`,
        )
          .then((response) => response.text())
          .catch(() => undefined),
      ])
      return source === undefined ? { document } : { document, source }
    },

    fetchChapterAudio: (textHref) =>
      requestJson<ChapterAudio>(
        `${api}/debug/chapter-audio?href=${encodeURIComponent(textHref)}`,
      ),

    resolveAudio: async (ref, envelope) => {
      if (envelope.latest) {
        const manifest = await fetchReadingManifest().catch(() => null)
        const href = audioHrefs(manifest).get(ref.track)
        if (href) return { url: `${api}/read/${encodePath(href)}`, offset: 0 }
      }
      const source = envelope.report.tracks.find(
        (track) => track.name === ref.track,
      )?.source
      if (!hasOriginalAudio || !source) return null
      return {
        url: `${api}/listen/${encodePath(source.file)}`,
        offset: source.start,
      }
    },
  }
}
