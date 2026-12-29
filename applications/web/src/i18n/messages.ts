import { deepmergeCustom } from "deepmerge-ts"
import { type Messages } from "next-intl"

import { type LocaleCode } from "@storyteller/intl/locales"

import { prefixFallbackMessages } from "./fallback"

// These imports have to be spelled out. For a dynamic import such as
// `@storyteller/intl/messages/${locale}.json`, turbopack only bundles one of
// the matching package exports, so every other locale fails at runtime.
const translations: Record<
  Exclude<LocaleCode, "en">,
  () => Promise<{ default: object }>
> = {
  fr: () => import("@storyteller/intl/messages/fr.json"),
  nl: () => import("@storyteller/intl/messages/nl.json"),
}

export function resolveLocale(value: string | undefined): LocaleCode {
  return value !== undefined && Object.hasOwn(translations, value)
    ? (value as keyof typeof translations)
    : "en"
}

const merge = deepmergeCustom({
  enableImplicitDefaultMerging: true,
  // for some reason stuff like `"Select {book}"` becomes `["Select", ["book"]]`
  // we shouldnt merge them. The locale version should just override it
  mergeArrays: false,
})

/** Messages for the given locale, with english for everything untranslated. */
export async function loadMessages(locale: LocaleCode): Promise<Messages> {
  const english = (await import("@storyteller/intl/messages/en.json")).default
  if (locale === "en") return english

  return merge(english, (await translations[locale]()).default) as Messages
}

/**
 * Same as `loadMessages`, but marks the english messages, so that
 * `useTranslation` can pick those out and render a special component urging
 * the user to contribute to the translation. Only `useTranslation` removes the
 * mark, so these should not be used with `getTranslations`.
 */
export async function loadClientMessages(
  locale: LocaleCode,
): Promise<Messages> {
  const english = (await import("@storyteller/intl/messages/en.json")).default
  if (locale === "en") return english

  return merge(
    prefixFallbackMessages(english),
    (await translations[locale]()).default,
  ) as Messages
}
