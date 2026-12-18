"use client"

import { type ReactNode } from "react"

import { useCommon, useTranslation } from "@storyteller/intl"
import { Badge } from "@storyteller/web-ui/badge"
import { Button } from "@storyteller/web-ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@storyteller/web-ui/dropdown-menu"
import { IconReadaloud } from "@storyteller/web-ui/icons"

import { V3Link } from "@v3/_/components/v3-link"
import { useReportPanel } from "@v3/_/hooks/use-report-panel"
import { cn } from "@v3/_/lib/utils"

import { GRADE_TILE } from "@/app/(v3)/v3/_/components/books/grade-pill"
import { JobErrorMessage } from "@/app/(v3)/v3/_/components/processing/JobErrorMessage"
import { useStageLabels } from "@/app/(v3)/v3/_/components/processing/useStageLabels"
import {
  useFormatDate,
  useFormatDuration,
  useFormatRelativeTime,
} from "@/app/(v3)/v3/_/lib/formatters"
import { type BookWithRelations } from "@/database/books"
import { usePermission } from "@/hooks/usePermission"
import * as icon from "@/icons"
import {
  useCancelProcessingMutation,
  useGetAlignmentEstimateQuery,
  useGetBookAlignmentReportQuery,
  useGetJobsQuery,
} from "@/store/api"
import { STAGES } from "@/work/stages"

import { CollapsibleSection } from "./sections/CollapsibleSection"
import { DetailRow } from "./sections/DetailsSection"
import {
  type ProcessRestart,
  type ProcessingPosition,
  useProcessingRun,
} from "./useProcessingRun"

export function ProcessingDropdown({
  positions,
  onSelect,
  triggerLabel,
  triggerIcon,
  size = "sm",
}: {
  positions: ProcessingPosition[]
  onSelect: (restart: ProcessRestart, modifiers: { shiftKey: boolean }) => void
  triggerLabel: string
  triggerIcon?: ReactNode
  size?: "sm" | "xs"
}) {
  const tp = useTranslation("Processing")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size={size}>
            {triggerIcon}
            {triggerLabel}
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-fit">
        {positions.map((position) => (
          <DropdownMenuItem
            key={position.key}
            disabled={position.disabled}
            onClick={(event) => {
              onSelect(position.restart, { shiftKey: event.shiftKey })
            }}
          >
            {position.icon}
            {tp(position.labelKey)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ProcessingSection({ book }: { book: BookWithRelations }) {
  const [cancelProcessing] = useCancelProcessingMutation()
  const canProcess = usePermission("bookProcess")
  const { start, dialog, positions } = useProcessingRun([book])

  const hasEbook = book.ebook !== null
  const hasAudiobook = book.audiobook !== null
  const canCreateReadaloud = hasEbook && hasAudiobook && !book.readaloud

  const readaloudStatus = book.readaloud?.status

  const t = useTranslation("BookDetailsPage.alignment")
  const tp = useTranslation("Processing")
  const c = useCommon()
  const stageLabels = useStageLabels()

  const formatDate = useFormatDate()
  const formatDuration = useFormatDuration()

  const { data: latestFinishedJob } = useGetJobsQuery(
    {
      statuses: ["DONE"],
      jobType: "book_align",
      bookUuid: book.uuid,
      sort: "finishedAt",
      order: "desc",
      limit: 1,
    },
    { skip: readaloudStatus !== "ALIGNED" },
  )

  const { data: activeJobs } = useGetJobsQuery(
    {
      type: "active",
      jobType: "book_align",
      bookUuid: book.uuid,
      limit: 1,
    },
    { skip: readaloudStatus !== "PROCESSING" },
  )

  const { data: latestFailedJobs } = useGetJobsQuery(
    {
      statuses: ["ERROR"],
      jobType: "book_align",
      bookUuid: book.uuid,
      sort: "finishedAt",
      order: "desc",
      limit: 1,
    },
    { skip: readaloudStatus !== "ERROR" },
  )

  const activeJob = activeJobs?.[0]
  const latestFailedJob = latestFailedJobs?.[0]

  const activeEngine = activeJob?.config?.ctcEngine

  const { data: estimateData } = useGetAlignmentEstimateQuery(
    {
      bookUuid: book.uuid,
      engine: activeEngine ?? "",
      restart: activeJob?.restart || false,
    },
    { skip: readaloudStatus !== "PROCESSING" || !activeEngine },
  )

  const remainingSeconds = (() => {
    if (!estimateData || estimateData.estimateSeconds == null) return null
    const currentStage = book.readaloud?.currentStage
    const currentIndex = currentStage ? STAGES.indexOf(currentStage) : -1
    if (currentIndex === -1) return estimateData.estimateSeconds

    let total = 0
    for (const [i, stage] of STAGES.entries()) {
      const seconds = estimateData.stageSeconds[stage]
      if (seconds == null || i < currentIndex) continue
      total +=
        i === currentIndex
          ? seconds * (1 - (book.readaloud?.stageProgress ?? 0))
          : seconds
    }
    return total
  })()

  const alignedInDuration = (() => {
    const stats = latestFinishedJob?.[0]?.stats as
      | { totalWallMs: number }
      | null
      | undefined

    if (stats?.totalWallMs) {
      return formatDuration(stats.totalWallMs / 1000)
    }

    const job = latestFinishedJob?.[0]
    if (job?.finishedAt && job.startedAt) {
      const ms =
        new Date(job.finishedAt).getTime() - new Date(job.startedAt).getTime()
      return formatDuration(ms / 1000)
    }

    return null
  })()

  if (!readaloudStatus && !canCreateReadaloud && !canProcess) {
    return null
  }

  return (
    <CollapsibleSection
      sectionKey="alignment"
      title={t("title")}
      className="mb-3 flex flex-col gap-2"
    >
      {readaloudStatus === "ALIGNED" && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm">
            <icon.Check className="h-4 w-4 text-green-600" />
            <span>{t("aligned")}</span>
          </div>
          {canProcess && (
            <ProcessingDropdown
              positions={positions}
              onSelect={start}
              triggerLabel={tp("reprocess")}
            />
          )}
        </div>
      )}

      {readaloudStatus === "QUEUED" && (
        <div className="flex items-center justify-between">
          <span className="text-sm">{t("queued")}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void cancelProcessing({ uuid: book.uuid })}
          >
            <icon.Close className="mr-1 h-3 w-3" />
            {c("actions.cancel")}
          </Button>
        </div>
      )}

      {readaloudStatus === "PROCESSING" && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-sm">
              {book.readaloud
                ? stageLabels[book.readaloud.currentStage]
                : t("processing")}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void cancelProcessing({ uuid: book.uuid })}
            >
              <icon.Close className="mr-1 h-3 w-3" />
              {c("actions.cancel")}
            </Button>
          </div>

          <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
            <div
              className="bg-primary h-full rounded-full transition-all"
              style={{
                width: `${Math.floor((book.readaloud?.stageProgress ?? 0) * 100)}%`,
              }}
            />
          </div>

          {remainingSeconds != null && (
            <span className="text-tinted text-xs">
              {t("estimatedRemaining", {
                duration: formatDuration(remainingSeconds, {
                  approximate: true,
                }),
              })}
            </span>
          )}
        </div>
      )}

      {(readaloudStatus === "ERROR" || readaloudStatus === "STOPPED") && (
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1 text-sm">
            <div className="flex items-center gap-2">
              <icon.AlertTriangle className="text-destructive h-4 w-4" />
              <span>
                {readaloudStatus === "ERROR" ? t("error") : t("stopped")}
              </span>
            </div>
            {readaloudStatus === "ERROR" && latestFailedJob?.error && (
              <span className="text-muted-foreground">
                <JobErrorMessage
                  error={latestFailedJob.error}
                  bookUuid={book.uuid}
                />
              </span>
            )}
          </div>
          {canProcess && (
            <ProcessingDropdown
              positions={positions}
              onSelect={start}
              triggerLabel={t("retry")}
            />
          )}
        </div>
      )}

      {!readaloudStatus && canCreateReadaloud && (
        <Button
          size="sm"
          className="bg-cover-header max-w-40"
          onClick={(event) => {
            start(false, { shiftKey: event.shiftKey })
          }}
        >
          <IconReadaloud className="mr-1 h-4 w-4" />
          {t("createReadaloud")}
        </Button>
      )}

      {!readaloudStatus && !canCreateReadaloud && (
        <span className="text-muted-foreground text-sm">
          {t("unprocessed")}
        </span>
      )}

      {book.alignmentSummary?.grade && <AlignmentReportSummary book={book} />}

      {dialog}

      <div className="grid grid-cols-2 items-start gap-x-4 gap-y-2">
        {book.alignedAt && (
          <DetailRow label={t("lastAligned")}>
            <time dateTime={book.alignedAt} title={formatDate(book.alignedAt)}>
              {formatDate(book.alignedAt, { timeStyle: undefined })}
            </time>
          </DetailRow>
        )}

        {alignedInDuration && (
          <DetailRow label={t("alignedIn")}>{alignedInDuration}</DetailRow>
        )}

        {book.alignedWith && (
          <DetailRow label={t("transcriptionEngine")}>
            {book.alignedWith}
          </DetailRow>
        )}

        {book.alignedByStorytellerVersion && (
          <DetailRow label={t("storytellerVersion")}>
            {book.alignedByStorytellerVersion}
          </DetailRow>
        )}
      </div>
    </CollapsibleSection>
  )
}

function AlignmentReportSummary({ book }: { book: BookWithRelations }) {
  const { data } = useGetBookAlignmentReportQuery({ uuid: book.uuid })
  const { setReportMode } = useReportPanel()
  const tp = useTranslation("Processing")
  const tr = useTranslation("AlignmentReport")
  const tNouns = useTranslation("Common.Nouns")
  const relativeTime = useFormatRelativeTime()

  const grade = data?.summary.grade ?? book.alignmentSummary?.grade
  if (!grade) return null
  const summary = data?.summary

  const marks: { label: string; value: string }[] = summary
    ? [
        {
          label: tr("marks.sentences"),
          value:
            summary.sentencesTotal > 0
              ? `${Math.round((summary.sentencesMatched / summary.sentencesTotal) * 100)}%`
              : "—",
        },
        {
          label: tr("marks.audio"),
          value:
            summary.audioTotalSeconds > 0
              ? `${Math.round((summary.audioPlacedSeconds / summary.audioTotalSeconds) * 100)}%`
              : "—",
        },
        {
          label: tNouns("chapter", { count: summary.chapters }),
          value: `${summary.chapters}`,
        },
        ...[
          {
            label: tr("marks.skipped"),
            count: summary.excluded + summary.excludedByRule,
          },
          { label: tr("marks.toCheck"), count: summary.review },
          { label: tr("marks.pending"), count: summary.pending },
        ]
          .filter((mark) => mark.count > 0)
          .map((mark) => ({ label: mark.label, value: `${mark.count}` })),
      ]
    : []

  return (
    <div className="bg-card flex flex-col gap-3 rounded-lg border p-3">
      <div className="flex items-center gap-3">
        <Badge
          className={cn(
            "size-9 justify-center rounded-md border text-base font-semibold tabular-nums",
            GRADE_TILE[grade],
          )}
        >
          {grade}
        </Badge>
        <div className="flex flex-1 flex-wrap gap-x-4 gap-y-0.5">
          {marks.map((mark) => (
            <div key={mark.label} className="flex flex-col">
              <span className="text-sm font-medium tabular-nums">
                {mark.value}
              </span>
              <span className="text-muted-foreground text-xs">
                {mark.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <button
          type="button"
          onClick={() => void setReportMode(true)}
          className="hover:text-primary inline-flex items-center gap-1 hover:underline"
        >
          <icon.FileText className="size-3.5" /> {tp("viewReport")}
        </button>
        {data?.jobUuid && (
          <V3Link
            href="/settings?tab=queue"
            className="hover:text-primary inline-flex items-center gap-1 hover:underline"
          >
            <icon.Briefcase className="size-3.5" />{" "}
            {tr("createdByJob", {
              relativeTime: relativeTime(data.createdAt, { now: new Date() }),
            })}
          </V3Link>
        )}
      </div>
    </div>
  )
}
