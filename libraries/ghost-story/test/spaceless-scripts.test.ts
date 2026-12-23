import { describe, expect, it } from "vitest"

import {
  spacelessScriptPattern,
  startsWithSpacelessScript,
} from "../src/utilities/SpacelessScripts.ts"

describe("spaceless scripts", () => {
  it("matches characters from scripts without word separators", () => {
    expect(spacelessScriptPattern.test("日")).toBe(true)
    expect(spacelessScriptPattern.test("ก")).toBe(true)
    expect(spacelessScriptPattern.test("a")).toBe(false)
    expect(spacelessScriptPattern.test("。")).toBe(false)
  })

  it("detects whether text starts with a spaceless script", () => {
    expect(startsWithSpacelessScript("日本語")).toBe(true)
    expect(startsWithSpacelessScript("English")).toBe(false)
    expect(startsWithSpacelessScript("")).toBe(false)
  })
})
