"use client"

import { useCallback } from "react"

import { type AudioExclusion } from "@storyteller/alignment-reports"

import { useReviewer } from "./ReviewerContext.tsx"
import { useSaveDecisions } from "./queries.ts"
import {
  type BookAlignmentReportView,
  type Judgment,
} from "./schema/alignmentReport.ts"

export type DecisionChange = {
  judgments?: Record<string, Judgment | null>
  tracks?: Record<string, boolean>
  excludeRanges?: AudioExclusion[]
  restoreRanges?: AudioExclusion[]
}

function covers(outer: AudioExclusion, inner: AudioExclusion): boolean {
  if (outer.track !== inner.track) return false
  const outerStart = outer.start ?? Number.NEGATIVE_INFINITY
  const outerEnd = outer.end ?? Number.POSITIVE_INFINITY
  const innerStart = inner.start ?? Number.NEGATIVE_INFINITY
  const innerEnd = inner.end ?? Number.POSITIVE_INFINITY
  return outerStart <= innerStart && outerEnd >= innerEnd
}

export type DecisionEditor = (change: DecisionChange) => void

export function useDecisionEditor(
  view: BookAlignmentReportView,
): DecisionEditor | null {
  const { saveDecisions } = useReviewer()
  const { mutate: save } = useSaveDecisions()

  const edit = useCallback(
    (change: DecisionChange) => {
      const chapters = new Map(Object.entries(view.decisions.chapters))
      for (const [href, judgment] of Object.entries(change.judgments ?? {})) {
        if (judgment) chapters.set(href, judgment)
        else chapters.delete(href)
      }

      let audio = [...view.decisions.audio]
      for (const [track, excluded] of Object.entries(change.tracks ?? {})) {
        audio = audio.filter((exclusion) => exclusion.track !== track)
        if (excluded) audio.push({ track, start: null, end: null })
      }
      for (const range of change.restoreRanges ?? []) {
        audio = audio.filter((exclusion) => !covers(exclusion, range))
      }
      audio.push(...(change.excludeRanges ?? []))

      save({ chapters: Object.fromEntries(chapters), audio })
    },
    [view, save],
  )

  return saveDecisions ? edit : null
}
