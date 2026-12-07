import { describe, expect, it } from "vitest"

import {
  ReadaloudManifestSchema,
  guidedNavigationHref,
} from "./readaloudManifest.ts"

const manifest = ReadaloudManifestSchema.parse({
  metadata: { title: "Book" },
  readingOrder: [
    {
      href: "GND/ch1.json",
      type: "application/guided-navigation+json",
      properties: {
        references: [
          {
            href: "OEBPS/Text/chapter%201.xhtml#s1",
            type: "application/xhtml+xml",
          },
          { href: "Audio/book.m4b#t=0,120", type: "audio/mp4" },
        ],
      },
    },
    {
      href: "GND/ch2.json",
      properties: {
        references: [{ href: "OEBPS/Text/chapter2.xhtml" }],
      },
    },
  ],
})

describe("guidedNavigationHref", () => {
  it("finds the document that references a text file", () => {
    expect(guidedNavigationHref(manifest, "OEBPS/Text/chapter2.xhtml")).toBe(
      "GND/ch2.json",
    )
  })

  it("ignores fragments and percent-encoding", () => {
    expect(guidedNavigationHref(manifest, "OEBPS/Text/chapter 1.xhtml")).toBe(
      "GND/ch1.json",
    )
  })

  it("returns null for a text file without guided navigation", () => {
    expect(guidedNavigationHref(manifest, "OEBPS/Text/cover.xhtml")).toBeNull()
  })
})
