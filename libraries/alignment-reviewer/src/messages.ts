import { type Messages } from "use-intl"

import { type LocaleCode } from "@storyteller/intl"
import en from "@storyteller/intl/messages/en.json"
import fr from "@storyteller/intl/messages/fr.json"
import nl from "@storyteller/intl/messages/nl.json"

export type ReviewerMessages = Pick<Messages, "AlignmentReport" | "Player">

export type MessageOverrides = DeepPartial<ReviewerMessages>

type DeepPartial<T> = {
  [Key in keyof T]?: T[Key] extends string ? string : DeepPartial<T[Key]>
}

type MessageTree = { [key: string]: string | MessageTree }

function isTree(value: unknown): value is MessageTree {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function merge(base: MessageTree, overrides: MessageTree): MessageTree {
  const merged: MessageTree = { ...base }
  for (const [key, value] of Object.entries(overrides)) {
    const current = merged[key]
    merged[key] =
      isTree(value) && isTree(current) ? merge(current, value) : value
  }
  return merged
}

const english: ReviewerMessages = {
  AlignmentReport: en.AlignmentReport,
  Player: en.Player,
}

const translations: Record<LocaleCode, MessageTree> = {
  en: english,
  fr: { AlignmentReport: fr.AlignmentReport, Player: fr.Player },
  nl: { AlignmentReport: nl.AlignmentReport, Player: nl.Player },
}

export function reviewerMessages(
  locale: LocaleCode,
  overrides: MessageOverrides | undefined,
): ReviewerMessages {
  const localized = merge(english, translations[locale])
  return (
    overrides ? merge(localized, overrides) : localized
  ) as ReviewerMessages
}
