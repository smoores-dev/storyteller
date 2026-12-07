import { beforeEach, describe, expect, it } from "vitest"

import { type ResolvedAudio } from "../../types.ts"
import { type Clip, clipKey, formatClock } from "../clip.ts"
import { createPlayer } from "../player.ts"

class FakeAudio {
  src = ""
  preload = ""
  currentTime = 0
  duration = 0
  playbackRate = 1
  paused = true
  loads = 0
  listeners = new Map<string, Set<() => void>>()

  addEventListener(type: string, listener: () => void) {
    const set = this.listeners.get(type) ?? new Set()
    set.add(listener)
    this.listeners.set(type, set)
  }

  removeEventListener(type: string, listener: () => void) {
    this.listeners.get(type)?.delete(listener)
  }

  removeAttribute(name: string) {
    if (name === "src") this.src = ""
  }

  load() {
    this.loads += 1
  }

  play() {
    this.paused = false
    return Promise.resolve()
  }

  pause() {
    this.paused = true
    this.fire("pause")
  }

  fire(type: string) {
    for (const listener of this.listeners.get(type) ?? []) listener()
  }
}

let audio = new FakeAudio()

Object.defineProperty(globalThis, "document", {
  value: { createElement: () => audio },
  configurable: true,
  writable: true,
})

const offsets: Record<string, ResolvedAudio | null> = {
  "00001.mp4": { url: "https://audio.test/00001.mp4", offset: 0 },
  "00002.mp4": { url: "https://audio.test/00002.mp4", offset: 0 },
  "00003.mp4": { url: "https://audio.test/original.m4b", offset: 100 },
  "missing.mp4": null,
}

const player = createPlayer((clip) =>
  Promise.resolve(offsets[clip.track] ?? null),
)

const clipA: Clip = {
  track: "00001.mp4",
  start: 10,
  end: 40,
  label: "Chapter 1",
}

const clipB: Clip = {
  track: "00002.mp4",
  start: 0,
  end: 20,
  label: "Chapter 2",
}

function metadata(duration: number) {
  audio.duration = duration
  audio.fire("loadedmetadata")
}

function settle() {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

describe("formatClock", () => {
  it("formats minutes and seconds", () => {
    expect(formatClock(0)).toBe("0:00")
    expect(formatClock(8)).toBe("0:08")
    expect(formatClock(68.9)).toBe("1:08")
    expect(formatClock(1088)).toBe("18:08")
  })

  it("formats hours", () => {
    expect(formatClock(3600)).toBe("1:00:00")
    expect(formatClock(3671)).toBe("1:01:11")
  })

  it("falls back for junk input", () => {
    expect(formatClock(-4)).toBe("0:00")
    expect(formatClock(Number.NaN)).toBe("0:00")
  })
})

describe("clipKey", () => {
  it("separates clips by range", () => {
    expect(clipKey(clipA)).not.toBe(clipKey({ ...clipA, end: 41 }))
    expect(clipKey(clipA)).toBe(clipKey({ ...clipA }))
  })
})

describe("player", () => {
  beforeEach(() => {
    player.destroy()
    player.setRate(1)
    audio = new FakeAudio()
  })

  it("plays a clip from its start", async () => {
    player.play(clipA)
    await settle()
    expect(audio.src).toBe("https://audio.test/00001.mp4")
    metadata(120)
    expect(audio.currentTime).toBe(10)
    expect(audio.paused).toBe(false)
  })

  it("toggles when the same clip is played again", async () => {
    player.play(clipA)
    await settle()
    player.play(clipA)
    expect(audio.paused).toBe(true)
    player.play(clipA)
    expect(audio.paused).toBe(false)
  })

  it("clamps seeking to the clip window", async () => {
    player.play(clipA)
    await settle()
    metadata(120)
    player.seek(200)
    expect(audio.currentTime).toBe(40)
    player.seek(0)
    expect(audio.currentTime).toBe(10)
    player.skip(5)
    expect(audio.currentTime).toBe(15)
  })

  it("leaves a start only clip free to seek anywhere", async () => {
    player.play({ track: "00002.mp4", start: 60, label: "Reel click" })
    await settle()
    metadata(120)
    expect(audio.currentTime).toBe(60)
    player.seek(0)
    expect(audio.currentTime).toBe(0)
    player.seek(500)
    expect(audio.currentTime).toBe(120)
  })

  it("seeks within the loaded file instead of reloading it", async () => {
    player.play(clipA)
    await settle()
    metadata(120)
    const loads = audio.loads
    player.play({ track: clipA.track, start: 60, label: "Sentence" })
    await settle()
    expect(audio.loads).toBe(loads)
    expect(audio.currentTime).toBe(60)
    expect(audio.paused).toBe(false)
    player.seek(500)
    expect(audio.currentTime).toBe(120)
  })

  it("releases the window for the whole file", async () => {
    player.play(clipA)
    await settle()
    metadata(120)
    player.wholeFile()
    expect(player.getSnapshot().unbounded).toBe(true)
    player.seek(0)
    expect(audio.currentTime).toBe(0)
    player.seek(500)
    expect(audio.currentTime).toBe(120)
  })

  it("pauses at the clip end", async () => {
    player.play(clipA)
    await settle()
    metadata(120)
    audio.currentTime = 40
    audio.fire("timeupdate")
    expect(audio.paused).toBe(true)
  })

  it("advances through a queue at each clip end", async () => {
    player.playAll([clipA, clipB])
    await settle()
    metadata(120)
    audio.currentTime = 40
    audio.fire("timeupdate")
    await settle()
    expect(audio.src).toBe("https://audio.test/00002.mp4")
    expect(audio.paused).toBe(false)
    metadata(120)
    audio.currentTime = 20
    audio.fire("timeupdate")
    await settle()
    expect(audio.paused).toBe(true)
    expect(audio.src).toBe("https://audio.test/00002.mp4")
  })

  it("restarts from the clip start after reaching the end", async () => {
    player.play(clipA)
    await settle()
    metadata(120)
    audio.currentTime = 40
    audio.fire("timeupdate")
    player.toggle()
    expect(audio.currentTime).toBe(10)
    expect(audio.paused).toBe(false)
  })

  it("applies the playback rate to later clips", async () => {
    player.setRate(1.5)
    player.play(clipA)
    await settle()
    expect(audio.playbackRate).toBe(1.5)
  })

  it("stops and forgets the clip", async () => {
    player.play(clipA)
    await settle()
    player.stop()
    expect(audio.paused).toBe(true)
    expect(player.getSnapshot().clip).toBeNull()
    player.seek(30)
    expect(audio.currentTime).toBe(0)
  })

  it("works in track time when the file starts earlier", async () => {
    player.play({ track: "00003.mp4", start: 5, end: 15, label: "Part 3" })
    await settle()
    metadata(400)
    expect(audio.currentTime).toBe(105)
    expect(player.getSnapshot().currentTime).toBe(5)
    expect(player.getSnapshot().duration).toBe(300)
    player.seek(100)
    expect(audio.currentTime).toBe(115)
  })

  it("does nothing when the audio cannot be resolved", async () => {
    player.play({ track: "missing.mp4", start: 0, label: "Missing" })
    await settle()
    expect(audio.src).toBe("")
    expect(player.getSnapshot().clip).toBeNull()
  })

  it("keeps only the latest of overlapping requests", async () => {
    player.play(clipA)
    player.play(clipB)
    await settle()
    expect(audio.src).toBe("https://audio.test/00002.mp4")
    expect(player.getSnapshot().clip).toBe(clipB)
  })
})
