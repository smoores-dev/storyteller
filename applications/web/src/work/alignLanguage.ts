import { Epub } from "@storyteller/epub"

import { type BookWithRelations } from "@/database/books"

import { type RunConfig } from "./runConfig"

export async function resolveAlignLocale(
  book: BookWithRelations,
  config: RunConfig | null,
): Promise<Intl.Locale> {
  const tag = (config?.language ?? book.language)?.trim()

  let locale: Intl.Locale | null
  if (tag) {
    try {
      locale = new Intl.Locale(tag)
    } catch {
      throw new Error("invalid_language")
    }
  } else {
    if (!book.ebook) throw new Error("invalid_language")
    using epub = await Epub.from(book.ebook.filepath)
    locale = await epub.getLanguage()
  }

  if (!locale || locale.language === "und") {
    throw new Error("invalid_language")
  }

  return locale
}
