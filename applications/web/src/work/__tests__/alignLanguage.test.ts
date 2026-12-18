import { describe, expect, it, vi } from "vitest"

import { type BookWithRelations } from "@/database/books"
import { resolveAlignLocale } from "@/work/alignLanguage"
import { type RunConfig } from "@/work/runConfig"

const epubLanguage = vi.hoisted(() => ({ value: null as string | null }))

vi.mock("@storyteller/epub", () => ({
  Epub: {
    from: vi.fn(() =>
      Promise.resolve({
        getLanguage: () =>
          Promise.resolve(
            epubLanguage.value ? new Intl.Locale(epubLanguage.value) : null,
          ),
        [Symbol.dispose]: () => {},
      }),
    ),
  },
}))

function makeBook(language: string | null) {
  return {
    language,
    ebook: { filepath: "/library/book.epub" },
  } as BookWithRelations
}

function makeConfig(language: string | null) {
  return { language } as RunConfig
}

async function resolveError(promise: Promise<unknown>) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  )
  return (err as Error).message
}

describe("resolveAlignLocale", () => {
  it("uses the book's language", async () => {
    const locale = await resolveAlignLocale(makeBook("pt-BR"), null)
    expect(locale.toString()).toBe("pt-BR")
  })

  it("prefers the run config's language over the book's", async () => {
    const locale = await resolveAlignLocale(makeBook("en"), makeConfig("fr"))
    expect(locale.toString()).toBe("fr")
  })

  it("falls back to the EPUB's language", async () => {
    epubLanguage.value = "de"
    const locale = await resolveAlignLocale(makeBook(null), null)
    expect(locale.toString()).toBe("de")
  })

  it("fails with invalid_language when no language can be found", async () => {
    epubLanguage.value = null
    expect(await resolveError(resolveAlignLocale(makeBook(null), null))).toBe(
      "invalid_language",
    )
  })

  it("treats a blank language as invalid", async () => {
    epubLanguage.value = null
    expect(await resolveError(resolveAlignLocale(makeBook("  "), null))).toBe(
      "invalid_language",
    )
  })

  it("treats 'und' as invalid", async () => {
    expect(await resolveError(resolveAlignLocale(makeBook("und"), null))).toBe(
      "invalid_language",
    )
  })

  it("fails with invalid_language for a malformed tag", async () => {
    expect(
      await resolveError(resolveAlignLocale(makeBook("not a language"), null)),
    ).toBe("invalid_language")
  })
})
