import assert from "node:assert"

import { describe, it } from "vitest"

import { prefixFallbackMessages } from "@/i18n/fallback"

describe("prefixFallbackMessages", () => {
  it("prefixes plain messages at any depth", () => {
    assert.deepStrictEqual(
      prefixFallbackMessages({ title: "Home", nested: { read: "Read" } }),
      {
        title: "__fallback__Home",
        nested: { read: "__fallback__Read" },
      },
    )
  })

  it("leaves precompiled messages as they are", () => {
    const messages = {
      duration: [["hours"], ":", ["minutes"]],
      books: [["count", 2, { one: "This book", other: "These books" }]],
    }

    assert.deepStrictEqual(prefixFallbackMessages(messages), messages)
  })
})
