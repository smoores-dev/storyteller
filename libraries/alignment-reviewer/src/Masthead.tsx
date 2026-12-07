"use client"

import { type ReactNode } from "react"
import { useFormatter } from "use-intl"

import { useTranslation } from "@storyteller/intl"

import { formatClock } from "./audio/clip.ts"
import { cn } from "./cn.ts"
import { type BookAlignmentReportView } from "./schema/alignmentReport.ts"
import {
  GRADE_TILE,
  GRADE_VERDICT,
  TONE_TEXT,
  confidenceTone,
  percentTone,
} from "./shared.ts"

function percentOf(part: number, whole: number): number | null {
  return whole > 0 ? (part / whole) * 100 : null
}

function Stat({
  percent,
  label,
  sub,
}: {
  percent: number | null
  label: string
  sub: string
}) {
  return (
    <span className="flex items-baseline gap-1.5 whitespace-nowrap">
      <span
        className={cn(
          "text-sm font-medium tabular-nums",
          TONE_TEXT[percentTone(percent)],
        )}
      >
        {percent === null ? "—" : `${Math.round(percent)}%`}
      </span>
      <span className="text-muted-foreground text-xs">{label}</span>
      <span className="text-muted-foreground/70 text-[11px] tabular-nums">
        {sub}
      </span>
    </span>
  )
}

function Count({ value, label }: { value: number; label: string }) {
  if (value === 0) return null
  return (
    <span className="flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-sm font-medium tabular-nums">{value}</span>
      <span className="text-muted-foreground text-xs">{label}</span>
    </span>
  )
}

export function Masthead({
  view,
  narrow,
  actions,
}: {
  view: BookAlignmentReportView
  narrow: boolean
  actions: ReactNode
}) {
  const t = useTranslation("AlignmentReport")
  const format = useFormatter()
  const { summary } = view
  const verdict = GRADE_VERDICT[summary.grade]

  const provenance = [
    format.dateTime(new Date(view.createdAt), {
      dateStyle: "medium",
      timeStyle: "short",
    }),
    view.description ?? null,
  ].filter((part): part is string => part !== null)

  return (
    <section
      className={cn(
        "bg-card flex w-fit max-w-full items-center gap-3 rounded-md border px-3 py-2",
        narrow && "w-full",
      )}
    >
      <div
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-md border text-xl",
          GRADE_TILE[summary.grade],
        )}
      >
        <span className="font-heading leading-none font-medium">
          {summary.grade}
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 className="font-heading text-base leading-tight font-medium">
          {t(`verdict.${verdict}`)}
        </h2>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
          <Stat
            percent={percentOf(
              summary.sentencesMatched,
              summary.sentencesTotal,
            )}
            label={t("stats.sentences")}
            sub={t("stats.sentencesSub", {
              aligned: summary.sentencesMatched,
              total: summary.sentencesTotal,
            })}
          />
          <Stat
            percent={percentOf(
              summary.audioPlacedSeconds,
              summary.audioTotalSeconds,
            )}
            label={t("stats.audio")}
            sub={t("stats.audioSub", {
              placed: formatClock(summary.audioPlacedSeconds),
              total: formatClock(summary.audioTotalSeconds),
            })}
          />
          <span className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span
              className={cn(
                "text-sm font-medium tabular-nums",
                TONE_TEXT[confidenceTone(summary.confidence)],
              )}
            >
              {summary.confidence === null
                ? "—"
                : summary.confidence.toFixed(0)}
            </span>
            <span className="text-muted-foreground text-xs">
              {t("stats.confidence")}
            </span>
          </span>
          <Count
            value={summary.excluded + summary.excludedByRule}
            label={t("stats.skipped")}
          />
          <Count value={summary.review} label={t("stats.toCheck")} />
        </div>
        {summary.pending > 0 && (
          <span className="text-primary text-[11px]">
            {t("pending.summary", { count: summary.pending })}
          </span>
        )}
        <span className="text-muted-foreground/80 truncate text-[11px]">
          {provenance.join(" · ")}
        </span>
      </div>
      {actions && <div className="ml-2 shrink-0 self-start">{actions}</div>}
    </section>
  )
}
