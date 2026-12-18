import { describe, expect, it } from "vitest"

import { trackNameFromHref } from "./view.ts"

describe("trackNameFromHref", () => {
  it.each([
    ["Audio/00001-00001.mp4", "00001-00001.mp4"],
    ["OEBPS/Audio/CD1/01.mp3", "CD1/01.mp3"],
    ["../Audio/Disc%201/My%20Book.m4b#t=0,12", "Disc 1/My Book.m4b"],
    ["media/track.mp3", "track.mp3"],
    ["Audio/100%.mp3", "100%.mp3"],
  ])("reads %s as %s", (href, name) => {
    expect(trackNameFromHref(href)).toBe(name)
  })
})
