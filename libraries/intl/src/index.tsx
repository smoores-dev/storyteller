"use client"

import { createContext, useContext, type ReactNode } from "react"
import type { JSX } from "react/jsx-runtime"
/* eslint-disable @typescript-eslint/no-unnecessary-type-parameters */
/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  type MessageKeys,
  type Messages,
  type NamespaceKeys,
  type NestedKeyOf,
  type NestedValueOf,
  type createTranslator,
  // oxlint-disable-next-line storyteller/no-next-intl-use-translations
  useTranslations,
} from "use-intl"
import { IntlProvider as UseIntlProvider } from "use-intl/react"

import type { LocaleCode } from "./locales.ts"

declare module "use-intl" {
  interface AppConfig {
    Locale: LocaleCode
    Messages: typeof import("../messages/en.json", {
      with: { type: "json" },
    })
  }
}
type IntlMessages = Record<string, any>
// taken from next-intl
type NamespacedMessageKeys<
  TranslatorMessages extends IntlMessages,
  Namespace extends NamespaceKeys<
    TranslatorMessages,
    NestedKeyOf<TranslatorMessages>
  > = never,
> = MessageKeys<
  NestedValueOf<
    {
      "!": TranslatorMessages
    },
    [Namespace] extends [never] ? "!" : `!.${Namespace}`
  >,
  NestedKeyOf<
    NestedValueOf<
      {
        "!": TranslatorMessages
      },
      [Namespace] extends [never] ? "!" : `!.${Namespace}`
    >
  >
>

export type RichTags = Record<string, (chunks: ReactNode) => JSX.Element>

function withRichTags(richTags: RichTags, values: unknown) {
  return { ...richTags, ...(values as Record<string, unknown> | undefined) }
}

const RichTagsContext = createContext<RichTags>({})

export function RichTagsProvider({
  children,
  richTags,
}: {
  children: ReactNode
  richTags: RichTags
}) {
  return <RichTagsContext value={richTags}>{children}</RichTagsContext>
}

export function IntlProvider({
  children,
  richTags,
  locale = "en",
  messages,
}: {
  children: ReactNode
  richTags: RichTags
  locale: LocaleCode
  messages: Messages
}) {
  return (
    <RichTagsProvider richTags={richTags}>
      <UseIntlProvider locale={locale} messages={messages}>
        {children}
      </UseIntlProvider>
    </RichTagsProvider>
  )
}

// put at the start of untranslated messages by the web app
const FALLBACK_PREFIX = "__fallback__"

function stripFallbackPrefix<T>(result: T): T {
  return typeof result === "string" && result.startsWith(FALLBACK_PREFIX)
    ? (result.slice(FALLBACK_PREFIX.length) as T)
    : result
}

export function MissingMessageFallback({
  result,
  k,
  namespace,
}: {
  result: string
  k: string
  namespace?: string
}) {
  return (
    <span
      className="underline decoration-dashed"
      title={`Missing message: ${namespace ? `${namespace}.` : ""}${k}`}
    >
      {result}
    </span>
  )
}

export function useTranslation<
  NestedKey extends NamespaceKeys<Messages, NestedKeyOf<Messages>> = never,
>(
  namespace?: NestedKey,
): ReturnType<typeof createTranslator<Messages, NestedKey>> & {
  plain: (
    key: NamespacedMessageKeys<Messages, NestedKey>,
    values?: Record<string, string | number>,
  ) => string
} {
  type T = ReturnType<typeof createTranslator<Messages, NestedKey>> & {
    plain: (
      key: NamespacedMessageKeys<Messages, NestedKey>,
      values?: Record<string, string | number>,
    ) => string
  }
  // oxlint-disable-next-line storyteller/no-next-intl-use-translations
  const t = useTranslations(namespace)
  const richTags = useContext(RichTagsContext)

  const fn = (<TargetKey extends NamespacedMessageKeys<Messages, NestedKey>>(
    ...args: Parameters<typeof t<TargetKey>>
  ) => {
    const [key, values, formats] = args
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
    const result = (t as any).rich(key, withRichTags(richTags, values), formats)

    if (typeof result === "string" && result.startsWith(FALLBACK_PREFIX)) {
      const k = args[0] as string
      return (
        <MissingMessageFallback
          namespace={namespace}
          k={k}
          result={stripFallbackPrefix(result)}
        />
      )
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return result
  }) as unknown as T

  return Object.assign(fn, {
    rich: (...args: Parameters<typeof t.rich>) => {
      const [key, values, formats] = args
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      return stripFallbackPrefix(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        (t as any).rich(key, withRichTags(richTags, values), formats),
      )
    },
    markup: (...args: Parameters<typeof t.markup>) =>
      stripFallbackPrefix(t.markup(...args)),
    raw: (...args: Parameters<typeof t.raw>) =>
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      stripFallbackPrefix(t.raw(...args)),
    has: t.has.bind(fn),
    plain: (
      key: NamespacedMessageKeys<Messages, NestedKey>,
      values?: Record<string, string | number>,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call
    ) => stripFallbackPrefix((t as any)(key, values)),
  })
}

export function useCommon() {
  return useTranslation("Common")
}

export { type LocaleCode, type LocaleEntry, locales } from "./locale-list.ts"
