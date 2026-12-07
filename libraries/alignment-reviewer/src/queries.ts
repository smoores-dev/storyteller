"use client"

import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useMemo } from "react"

import { type AlignmentDecisions } from "@storyteller/alignment-reports"

import { useReviewer } from "./ReviewerContext.tsx"
import { buildReportView } from "./alignmentReportView.ts"
import { manifestFromEpub } from "./epubManifest.ts"
import {
  type ReadaloudManifest,
  ReadaloudManifestSchema,
  guidedNavigationHref,
} from "./readaloudManifest.ts"
import {
  type GuidedNavigation,
  type Publication,
  type ReportEnvelope,
} from "./types.ts"

function reviewerKey(bookKey: string) {
  return ["alignment-reviewer", bookKey] as const
}

function decisionsKey(bookKey: string) {
  return [...reviewerKey(bookKey), "decisions"] as const
}

async function resourceText(resource: Promise<Blob | string>) {
  const content = await resource
  return typeof content === "string" ? content : content.text()
}

export function useReport(reportId: string | null) {
  const { bookKey, fetchReport } = useReviewer()
  return useQuery({
    queryKey: [...reviewerKey(bookKey), "report", reportId],
    queryFn: () => fetchReport(reportId),
  })
}

export function usePreviousReport(envelope: ReportEnvelope | undefined) {
  const { bookKey, fetchPreviousReport } = useReviewer()
  return useQuery({
    queryKey: [...reviewerKey(bookKey), "previous", envelope?.id],
    queryFn:
      fetchPreviousReport && envelope?.previousId
        ? () => fetchPreviousReport(envelope.id)
        : skipToken,
  })
}

export function usePlayableTracks(envelope: ReportEnvelope | undefined) {
  const { bookKey, resolveAudio } = useReviewer()
  return useQuery({
    queryKey: [...reviewerKey(bookKey), "playable", envelope?.id],
    queryFn: envelope
      ? async () => {
          const tracks = envelope.report.tracks
          const resolved = await Promise.all(
            tracks.map((track) =>
              resolveAudio({ track: track.name, start: 0 }, envelope).catch(
                () => null,
              ),
            ),
          )
          return tracks
            .filter((_track, index) => resolved[index] !== null)
            .map((track) => track.name)
        }
      : skipToken,
  })
}

export function useDecisions() {
  const { bookKey, fetchDecisions } = useReviewer()
  return useQuery({
    queryKey: decisionsKey(bookKey),
    queryFn: fetchDecisions ?? skipToken,
  })
}

export function useSaveDecisions() {
  const queryClient = useQueryClient()
  const { bookKey, saveDecisions } = useReviewer()
  const queryKey = decisionsKey(bookKey)

  return useMutation({
    mutationKey: queryKey,
    mutationFn: (decisions: AlignmentDecisions) =>
      saveDecisions ? saveDecisions(decisions) : Promise.resolve(decisions),
    onMutate: async (decisions) => {
      await queryClient.cancelQueries({ queryKey })
      const previous =
        queryClient.getQueryData<AlignmentDecisions | null>(queryKey) ?? null
      queryClient.setQueryData(queryKey, decisions)
      return { previous }
    },
    onError: (_error, _decisions, context) => {
      queryClient.setQueryData(queryKey, context?.previous ?? null)
    },
    onSuccess: (saved) => {
      if (queryClient.isMutating({ mutationKey: queryKey }) === 1) {
        queryClient.setQueryData(queryKey, saved)
      }
    },
  })
}

export function useEbookManifest() {
  const { bookKey, fetchEbookManifest, fetchPublicationResource } =
    useReviewer()
  return useQuery({
    queryKey: [...reviewerKey(bookKey), "manifest", "ebook"],
    queryFn:
      fetchEbookManifest ??
      (() =>
        manifestFromEpub((href) => fetchPublicationResource("ebook", href))),
  })
}

export function useReadaloudManifest(enabled: boolean) {
  const { bookKey, fetchPublicationResource } = useReviewer()
  return useQuery({
    queryKey: [...reviewerKey(bookKey), "manifest", "readaloud"],
    queryFn: enabled
      ? async (): Promise<ReadaloudManifest> =>
          ReadaloudManifestSchema.parse(
            JSON.parse(
              await resourceText(
                fetchPublicationResource("readaloud", "manifest.json"),
              ),
            ),
          )
      : skipToken,
  })
}

export function usePublicationText(
  publication: Publication,
  href: string | null,
) {
  const { bookKey, fetchPublicationResource } = useReviewer()
  return useQuery({
    queryKey: [...reviewerKey(bookKey), "publication", publication, href],
    queryFn:
      href === null
        ? skipToken
        : () => resourceText(fetchPublicationResource(publication, href)),
  })
}

export function useChapterText(href: string | null) {
  return usePublicationText("ebook", href)
}

export function useGuidedNavigation(href: string | null) {
  const { bookKey, fetchGuidedNavigation, fetchPublicationResource } =
    useReviewer()
  const readaloudManifest = useReadaloudManifest(!fetchGuidedNavigation)
  const manifest = readaloudManifest.data

  const lookUp =
    (textHref: string) => async (): Promise<GuidedNavigation | null> => {
      if (fetchGuidedNavigation) return fetchGuidedNavigation(textHref)
      const documentHref = manifest && guidedNavigationHref(manifest, textHref)
      if (!documentHref) return null
      const text = await resourceText(
        fetchPublicationResource("readaloud", documentHref),
      )
      return { document: JSON.parse(text) as unknown }
    }

  return useQuery({
    queryKey: [...reviewerKey(bookKey), "guided-navigation", href],
    queryFn:
      href !== null && (fetchGuidedNavigation || manifest)
        ? lookUp(href)
        : skipToken,
  })
}

export function useChapterAudio(href: string | null) {
  const { bookKey, fetchChapterAudio } = useReviewer()
  return useQuery({
    queryKey: [...reviewerKey(bookKey), "chapter-audio", href],
    queryFn:
      fetchChapterAudio && href !== null
        ? () => fetchChapterAudio(href)
        : skipToken,
  })
}

export function useReportView(
  reportId: string | null,
  bookTitle: string | null,
) {
  const report = useReport(reportId)
  const previous = usePreviousReport(report.data)
  const decisions = useDecisions()
  const ebookManifest = useEbookManifest()
  const playable = usePlayableTracks(report.data)

  const envelope = report.data
  const data = useMemo(
    () =>
      envelope &&
      buildReportView({
        report: envelope.report,
        reportId: envelope.id,
        createdAt: envelope.createdAt,
        description: envelope.description ?? null,
        latest: envelope.latest,
        bookTitle,
        previous: previous.data ?? null,
        decisions: decisions.data ?? null,
        ebookManifest: ebookManifest.data ?? null,
        isPlayable: (track) => playable.data?.includes(track.name) ?? false,
      }),
    [
      envelope,
      bookTitle,
      previous.data,
      decisions.data,
      ebookManifest.data,
      playable.data,
    ],
  )

  const isLoading =
    report.isLoading ||
    decisions.isLoading ||
    ebookManifest.isLoading ||
    playable.isLoading

  return {
    data: isLoading ? undefined : data,
    isLoading,
    isError: report.isError || decisions.isError,
  }
}
