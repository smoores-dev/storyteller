"use client"

import { type ReactNode, useRef } from "react"

import { useTranslation } from "@storyteller/intl"
import { Button } from "@storyteller/web-ui/button"
import * as icon from "@storyteller/web-ui/icons"
import { ScrollArea } from "@storyteller/web-ui/scroll-area"

import { ChapterDetail } from "./ChapterDetail.tsx"
import { Legend } from "./Legend.tsx"
import { LooseAudio } from "./LooseAudio.tsx"
import { Masthead } from "./Masthead.tsx"
import { PreviousReport } from "./PreviousReport.tsx"
import { Reel } from "./Reel.tsx"
import { SpineList } from "./SpineList.tsx"
import { PlayerDock } from "./audio/PlayerDock.tsx"
import { cn } from "./cn.ts"
import { type BookAlignmentReportView } from "./schema/alignmentReport.ts"
import { type Actions, type LinkComponent } from "./types.ts"
import { useDecisionEditor } from "./useDecisionEditor.ts"
import { useNarrow } from "./useNarrow.ts"
import { useReportSelection } from "./useReportSelection.ts"
import { useTracks } from "./useTracks.ts"

export function AlignmentReportContent({
  reportState,
  compact = false,
  onClose,
  onBack,
  embedded = false,
  linkComponent = "a",
  fullPageHref,
  showPrevious,
  onOpenReport,
  onShowPrevious,
  openHref,
  onOpenHrefChange,
  actions,
  audioNote,
}: {
  reportState: {
    data: BookAlignmentReportView | undefined
    isLoading: boolean
    isError: boolean
  }
  compact?: boolean | undefined
  onClose?: (() => void) | undefined
  onBack?: (() => void) | undefined
  embedded?: boolean | undefined
  linkComponent?: LinkComponent | undefined
  fullPageHref?: string | undefined
  onOpenReport: (next: string | null) => void
  showPrevious: boolean
  onShowPrevious: (value: boolean) => void
  openHref: string | null
  onOpenHrefChange: (href: string | null) => void
  actions?: Actions
  audioNote?: ReactNode
}) {
  // oxlint-disable-next-line react-compiler/react-compiler
  const { data, isLoading, isError } = reportState
  const t = useTranslation("AlignmentReport")
  const root = useRef<HTMLDivElement>(null)
  const narrow = useNarrow(root)

  return (
    <div ref={root} className="relative flex h-[100cqh] min-h-0 flex-col">
      <ReportHeader
        view={data}
        compact={compact}
        embedded={embedded}
        onClose={onClose}
        onBack={onBack}
        showPrevious={showPrevious}
        onShowPrevious={() => {
          onShowPrevious(true)
        }}
        onOpenLatest={() => {
          onOpenReport(null)
        }}
        linkComponent={linkComponent}
        fullPageHref={fullPageHref}
        audioNote={audioNote}
      />

      {isLoading && (
        <p className="text-muted-foreground p-4 text-sm">{t("loading")}</p>
      )}
      {isError && (
        <p className="text-muted-foreground p-4 text-sm">{t("notAvailable")}</p>
      )}

      {data && (
        <ReportBody
          view={data}
          narrow={narrow}
          openHref={openHref}
          onOpenHrefChange={onOpenHrefChange}
          actions={actions}
          previous={
            showPrevious && data.previous ? (
              <PreviousReport
                previous={data.previous}
                summary={data.summary}
                narrow={narrow}
                onOpen={onOpenReport}
                onHide={() => {
                  onShowPrevious(false)
                }}
              />
            ) : null
          }
        />
      )}

      <PlayerDock className="shrink-0" />
    </div>
  )
}

function ReportHeader({
  view,
  compact,
  embedded,
  onClose,
  onBack,
  showPrevious,
  onShowPrevious,
  onOpenLatest,
  linkComponent: Link,
  fullPageHref,
  audioNote,
}: {
  view: BookAlignmentReportView | undefined
  compact: boolean
  embedded: boolean
  onClose: (() => void) | undefined
  onBack: (() => void) | undefined
  showPrevious: boolean
  onShowPrevious: () => void
  onOpenLatest: () => void
  linkComponent: LinkComponent
  fullPageHref: string | undefined
  audioNote: ReactNode
}) {
  const t = useTranslation("AlignmentReport")

  return (
    <header className="flex shrink-0 items-center justify-between gap-3 px-4 py-2">
      <div className="flex min-w-0 items-center gap-2">
        {onBack && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="shrink-0"
            aria-label={t("back")}
            onClick={onBack}
          >
            <icon.ArrowLeft />
          </Button>
        )}
        {embedded ? (
          <span className="text-xs font-medium">{t("title")}</span>
        ) : (
          <h1
            className={cn(
              "font-heading truncate font-medium",
              compact ? "text-base" : "text-xl",
            )}
          >
            {view?.bookTitle ?? t("title")}
          </h1>
        )}
        {view && compact && fullPageHref && (
          <Link
            href={fullPageHref}
            className="text-muted-foreground hover:text-primary inline-flex items-center gap-1 text-[11px] hover:underline"
          >
            <icon.ExternalLink className="size-3" />
            {t("openFullPage")}
          </Link>
        )}
        {view && !view.latest && (
          <span className="flex shrink-0 items-center gap-1.5">
            <span className="bg-muted text-muted-foreground rounded px-1.5 py-px text-[11px] font-medium">
              {t("previous.older")}
            </span>
            <button
              type="button"
              onClick={onOpenLatest}
              className="text-muted-foreground hover:text-primary inline-flex items-center gap-1 text-[11px] hover:underline"
            >
              <icon.ArrowBack className="size-3" />
              {t("previous.latest")}
            </button>
          </span>
        )}
        {view && !view.audioAvailable && (
          <span className="text-muted-foreground inline-flex shrink-0 items-center gap-1 text-[11px]">
            <icon.VolumeOff className="size-3" />
            {t("audio.none")}
          </span>
        )}
        {view && view.audioAvailable && audioNote && (
          <span className="text-muted-foreground inline-flex shrink-0 items-center gap-1 text-[11px]">
            <icon.Volume className="size-3" />
            {audioNote}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {view?.previous && !showPrevious && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("previous.show")}
            title={t("previous.show")}
            onClick={onShowPrevious}
          >
            <icon.History />
          </Button>
        )}
        {onClose && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("close")}
            onClick={onClose}
          >
            <icon.Close />
          </Button>
        )}
      </div>
    </header>
  )
}

function ReportBody({
  view,
  narrow,
  openHref,
  onOpenHrefChange,
  actions,
  previous,
}: {
  view: BookAlignmentReportView
  narrow: boolean
  openHref: string | null
  onOpenHrefChange: (href: string | null) => void
  actions: Actions
  previous: ReactNode
}) {
  const audio = useTracks(view)
  const selection = useReportSelection(openHref, onOpenHrefChange)
  const editor = useDecisionEditor(view)

  const openItem =
    view.items.find((item) => item.href === selection.openHref) ??
    (narrow
      ? null
      : (view.items.find((item) => item.status === "aligned") ?? null))

  const openIndex = openItem
    ? view.items.findIndex((item) => item.href === openItem.href)
    : -1

  const step = (delta: number) => {
    const next = view.items[openIndex + delta]
    if (next) selection.setOpenHref(next.href)
  }

  const detail = (
    <ChapterDetail
      item={openItem}
      items={view.items}
      spans={view.spans}
      tracks={audio.tracks}
      editor={editor}
      onBack={
        narrow
          ? () => {
              selection.setOpenHref(null)
            }
          : undefined
      }
      onPrev={
        openIndex > 0
          ? () => {
              step(-1)
            }
          : undefined
      }
      onNext={
        openIndex >= 0 && openIndex < view.items.length - 1
          ? () => {
              step(1)
            }
          : undefined
      }
      narrow={narrow}
    />
  )

  const list = (
    <div className="flex min-w-0 flex-col gap-5">
      <SpineList
        items={view.items}
        spans={view.spans}
        tracks={audio.tracks}
        selection={selection}
        editor={editor}
      />
      <LooseAudio
        items={view.items}
        spans={view.spans}
        tracks={audio.tracks}
        editor={editor}
        narrow={narrow}
      />
    </div>
  )

  const top = (
    <>
      <div className="flex flex-wrap items-stretch gap-3">
        <Masthead
          view={view}
          narrow={narrow}
          actions={
            typeof actions === "function" ? actions(view.summary) : actions
          }
        />
        {previous}
      </div>
      <Reel
        tracks={audio.tracks}
        totalSeconds={audio.totalSeconds}
        items={view.items}
        spans={view.spans}
        selectedHref={openItem?.href ?? null}
        onSelect={selection.setOpenHref}
        narrow={narrow}
      />
      <Legend />
    </>
  )

  if (narrow) {
    return (
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4">
          {openItem ? detail : top}
          {!openItem && list}
        </div>
      </ScrollArea>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-3 px-4 pt-2 pb-3">{top}</div>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,24rem)_minmax(0,1fr)] gap-4 border-t">
        <ScrollArea className="h-full min-h-0 border-r">
          <div className="p-4 pr-3">{list}</div>
        </ScrollArea>
        <ScrollArea className="h-full min-h-0">
          <div className="h-full p-4 pl-0">{detail}</div>
        </ScrollArea>
      </div>
    </div>
  )
}
