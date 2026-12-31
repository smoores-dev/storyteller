import assert from "node:assert"

import { describe, it } from "vitest"

import { AudioPlayer, type AudioTrack } from "@/services/AudioPlayerService"

function createAudioElement() {
  return Object.assign(new EventTarget(), {
    src: "",
    currentTime: 0,
    duration: 10_000,
    paused: true,
    playbackRate: 1,
    load() {},
    pause() {},
    play: () => Promise.resolve(),
  }) as unknown as HTMLAudioElement
}

function track(name: string, starts?: number[]): AudioTrack {
  return {
    id: name,
    src: name,
    relativeUrl: name,
    url: name,
    type: "audio/mp4",
    chapters: starts?.map((start, index) => ({
      title: `${name} ${index + 1}`,
      start,
      end: starts[index + 1] ?? 1000,
    })),
  }
}

async function playerAt(tracks: AudioTrack[], index: number, time: number) {
  const player = new AudioPlayer("test")
  player.initialize(createAudioElement())
  await player.replacePlaylist(tracks, index, time)

  return {
    player,
    position: () => [
      player.getState().trackIndex,
      player.getState().currentTime,
    ],
  }
}

const ONE_FILE = [track("book", [0, 100, 200])]

const TWO_FILES = [track("a", [0, 100]), track("b", [0, 50])]

const PLAIN_FILES = [track("a"), track("b")]

describe("skipping chapters", () => {
  it.each([
    { tracks: ONE_FILE, from: [0, 30], to: [0, 100] },
    { tracks: ONE_FILE, from: [0, 250], to: [0, 250] },
    { tracks: TWO_FILES, from: [0, 130], to: [1, 0] },
    { tracks: PLAIN_FILES, from: [0, 130], to: [1, 0] },
    { tracks: PLAIN_FILES, from: [1, 130], to: [1, 130] },
  ])("goes on from $from to $to", async ({ tracks, from, to }) => {
    const { player, position } = await playerAt(
      tracks,
      from[0] ?? 0,
      from[1] ?? 0,
    )
    await player.skipToNextChapter()
    assert.deepEqual(position(), to)
  })

  it.each([
    { tracks: ONE_FILE, from: [0, 250], to: [0, 200] },
    { tracks: ONE_FILE, from: [0, 202], to: [0, 100] },
    { tracks: ONE_FILE, from: [0, 3], to: [0, 0] },
    { tracks: TWO_FILES, from: [1, 2], to: [0, 100] },
    { tracks: PLAIN_FILES, from: [1, 130], to: [1, 0] },
    { tracks: PLAIN_FILES, from: [1, 2], to: [0, 0] },
  ])("goes back from $from to $to", async ({ tracks, from, to }) => {
    const { player, position } = await playerAt(
      tracks,
      from[0] ?? 0,
      from[1] ?? 0,
    )
    await player.skipToPreviousChapter()
    assert.deepEqual(position(), to)
  })
})
