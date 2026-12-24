import { homedir } from "node:os"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { getAppDataDir } from "../src/utilities/FileSystem.ts"

const defaultDataDir = join(homedir(), ".local", "share", "ghost-story")

let originalXdgDataHome: string | undefined

beforeEach(() => {
  originalXdgDataHome = process.env["XDG_DATA_HOME"]
})

afterEach(() => {
  if (originalXdgDataHome === undefined) {
    delete process.env["XDG_DATA_HOME"]
  } else {
    process.env["XDG_DATA_HOME"] = originalXdgDataHome
  }
})

describe.skipIf(process.platform !== "linux")("getAppDataDir", () => {
  it("uses an absolute XDG data home", () => {
    const xdgDataHome = join("/", "tmp", "storyteller-xdg")
    process.env["XDG_DATA_HOME"] = xdgDataHome

    expect(getAppDataDir("ghost-story")).toBe(join(xdgDataHome, "ghost-story"))
  })

  it("uses the default when XDG data home is unset", () => {
    delete process.env["XDG_DATA_HOME"]

    expect(getAppDataDir("ghost-story")).toBe(defaultDataDir)
  })

  it("uses the default when XDG data home is empty", () => {
    process.env["XDG_DATA_HOME"] = ""

    expect(getAppDataDir("ghost-story")).toBe(defaultDataDir)
  })

  it("uses the default when XDG data home is relative", () => {
    process.env["XDG_DATA_HOME"] = "relative/data"

    expect(getAppDataDir("ghost-story")).toBe(defaultDataDir)
  })
})
