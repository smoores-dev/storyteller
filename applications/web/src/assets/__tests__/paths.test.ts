import { join, resolve } from "node:path"

import { describe, expect, it } from "vitest"

import {
  getChildPath,
  getInternalBookDirectory,
  getSafeFilepathSegment,
} from "@/assets/paths"
import { type Book } from "@/database/books"
import { ASSETS_DIR } from "@/directories"

describe("getSafeFilepathSegment", () => {
  it.each(["", ".", "..", "...", "-", "-.-", "   ", "\t\n"])(
    "names %j Untitled",
    (title) => {
      expect(getSafeFilepathSegment(title)).toBe("Untitled")
    },
  )

  it("keeps the suffix after the fallback name", () => {
    expect(getSafeFilepathSegment("...", ".epub")).toBe("Untitled.epub")
    expect(getSafeFilepathSegment(".", " [abc123]")).toBe("Untitled [abc123]")
  })

  it("leaves a usable title alone", () => {
    expect(getSafeFilepathSegment("Moby Dick...", ".epub")).toBe(
      "Moby Dick.epub",
    )
    expect(getSafeFilepathSegment("../Moby/Dick")).toBe("..-Moby-Dick")
  })
})

describe("getInternalBookDirectory", () => {
  it.each([".", "...", "-", " "])(
    "gives a book titled %j its own folder",
    (title) => {
      const directory = getInternalBookDirectory({
        title,
        assetDir: "",
      } as Book)

      expect(directory).toBe(join(ASSETS_DIR, "Untitled"))
      expect(resolve(directory)).not.toBe(resolve(ASSETS_DIR))
    },
  )
})

describe("getChildPath", () => {
  it("resolves a plain name inside the folder", () => {
    expect(getChildPath("/library/uploads", "Moby Dick.epub")).toBe(
      resolve("/library/uploads", "Moby Dick.epub"),
    )
  })

  it.each([
    "",
    ".",
    "..",
    "../escaped",
    "x/../../escaped",
    "nested/name",
    "back\\slash",
    "..\\escaped",
    "/etc/passwd",
  ])("rejects %j", (name) => {
    expect(getChildPath("/library/uploads", name)).toBeNull()
  })
})
