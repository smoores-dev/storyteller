import { describe, expect, it } from "vitest"

import { roundSeconds, spanSeconds, spanSentences } from "./index.ts"

describe("roundSeconds", () => {
  it("rounds to the millisecond", () => {
    expect(roundSeconds(1.23456)).toBe(1.235)
    expect(roundSeconds(2)).toBe(2)
  })
})

describe("spanSentences", () => {
  it("counts both ends of the span", () => {
    expect(spanSentences({ spine: 0, firstSentence: 3, lastSentence: 3 })).toBe(
      1,
    )
    expect(spanSentences({ spine: 0, firstSentence: 3, lastSentence: 7 })).toBe(
      5,
    )
  })
})

describe("spanSeconds", () => {
  it("measures the span's audio", () => {
    expect(spanSeconds({ audio: { track: 0, start: 1.5, end: 4 } })).toBe(2.5)
  })

  it("is zero without audio", () => {
    expect(spanSeconds({ audio: null })).toBe(0)
  })
})
