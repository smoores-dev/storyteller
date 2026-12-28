import assert from "node:assert"

import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, it } from "vitest"

import { IntlProvider, useTranslation } from "@storyteller/intl"

import {
  loadClientMessages,
  loadMessages,
  resolveLocale,
} from "@/i18n/messages"

describe("resolveLocale", () => {
  it("falls back to english for unknown locales", () => {
    assert.strictEqual(resolveLocale("nl"), "nl")
    assert.strictEqual(resolveLocale(undefined), "en")
    assert.strictEqual(resolveLocale("xx"), "en")
    assert.strictEqual(resolveLocale("constructor"), "en")
  })
})

describe("untranslated messages", () => {
  it("are plain english on the server", async () => {
    const messages = JSON.stringify(await loadMessages("nl"))

    assert.ok(!messages.includes("__fallback__"))
  })

  it("never show the fallback prefix in the client", async () => {
    const messages = await loadClientMessages("nl")
    // leave out the translation, so this doesn't depend on what nl.json has
    Object.assign(messages.InitPage, { password: "__fallback__Password" })

    function Example() {
      const t = useTranslation("InitPage")
      return createElement(
        "p",
        { title: t.plain("password") },
        t("password"),
        t.rich("password"),
      )
    }

    const html = renderToStaticMarkup(
      createElement(IntlProvider, {
        locale: "nl",
        messages,
        richTags: {},
        // oxlint-disable-next-line react/no-children-prop
        children: createElement(Example),
      }),
    )

    assert.ok(!html.includes("__fallback__"), html)
    assert.ok(html.includes("Missing message: InitPage.password"), html)
  })

  it("keep the values they are formatted with", async () => {
    const messages = await loadClientMessages("en")

    function Example() {
      const t = useTranslation("BookActions")
      const values = { size: "1 __fallback__" }
      return createElement(
        "p",
        { title: t.plain("clearCacheUsage", values) },
        t("clearCacheUsage", values),
      )
    }

    const html = renderToStaticMarkup(
      createElement(IntlProvider, {
        locale: "en",
        messages,
        richTags: {},
        // oxlint-disable-next-line react/no-children-prop
        children: createElement(Example),
      }),
    )

    const text = "This frees 1 __fallback__."
    assert.strictEqual(html, `<p title="${text}">${text}</p>`)
  })
})
