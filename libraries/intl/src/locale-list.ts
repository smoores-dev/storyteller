import type { LocaleCode } from "./locales.ts"

export type { LocaleCode }

export type LocaleEntry = {
  label: string
  value: string
  flag: string
}

export const locales = {
  en: {
    label: "English",
    value: "en",
    flag: "🇺🇸",
  },
  fr: {
    label: "Français",
    value: "fr",
    flag: "🇫🇷",
  },
  nl: {
    label: "Nederlands",
    value: "nl",
    flag: "🇳🇱",
  },
} as const satisfies Record<LocaleCode, LocaleEntry>
