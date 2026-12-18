"use client"

import { useTranslation } from "@storyteller/intl"

import { type Stage } from "@/work/stages"

export function useStageLabels(): Record<Stage, string> {
  const t = useTranslation("Processing")
  return {
    TRANSCRIBE_CHAPTERS: t("stage.TRANSCRIBE_CHAPTERS"),
    SYNC_CHAPTERS: t("stage.SYNC_CHAPTERS"),
  }
}
