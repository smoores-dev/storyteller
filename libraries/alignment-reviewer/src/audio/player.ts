import { type ResolvedAudio } from "../types.ts"

import { type Clip, clipKey } from "./clip.ts"

export type PlayerSnapshot = {
  clip: Clip | null
  playing: boolean
  currentTime: number
  duration: number
  rate: number
  unbounded: boolean
}

export type Player = {
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => PlayerSnapshot
  play: (clip: Clip) => void
  playAll: (clips: Clip[]) => void
  toggle: () => void
  seek: (seconds: number) => void
  skip: (delta: number) => void
  wholeFile: () => void
  stop: () => void
  setRate: (rate: number) => void
  destroy: () => void
}

type Loaded = ResolvedAudio & {
  clip: Clip
  bounds: { start: number; end: number } | null
}

export const emptySnapshot: PlayerSnapshot = {
  clip: null,
  playing: false,
  currentTime: 0,
  duration: 0,
  rate: 1,
  unbounded: false,
}

const END_MARGIN = 0.05

const STATE_EVENTS = [
  "play",
  "pause",
  "loadedmetadata",
  "durationchange",
  "seeked",
] as const

export function createPlayer(
  resolve: (clip: Clip) => Promise<ResolvedAudio | null>,
): Player {
  let element: HTMLAudioElement | null = null
  let queue: Clip[] = []
  let index = 0
  let loaded: Loaded | null = null
  let rate = 1
  let request = 0
  let snapshot = emptySnapshot
  const listeners = new Set<() => void>()

  function emit() {
    const duration = element?.duration ?? 0
    snapshot = {
      clip: loaded?.clip ?? null,
      playing: element !== null && !element.paused,
      currentTime:
        element && loaded
          ? Math.max(element.currentTime - loaded.offset, 0)
          : 0,
      duration:
        loaded && Number.isFinite(duration)
          ? Math.max(duration - loaded.offset, 0)
          : 0,
      rate,
      unbounded:
        loaded !== null &&
        loaded.clip.end !== undefined &&
        loaded.bounds === null,
    }
    for (const listener of listeners) listener()
  }

  function onTimeUpdate() {
    if (element && loaded?.bounds && !element.paused) {
      const time = element.currentTime - loaded.offset
      if (time >= loaded.bounds.end - END_MARGIN) {
        element.pause()
        if (index < queue.length - 1) void load(queue, index + 1)
      }
    }
    emit()
  }

  function audio(): HTMLAudioElement {
    if (element) return element
    const created = document.createElement("audio")
    created.preload = "metadata"
    for (const type of STATE_EVENTS) created.addEventListener(type, emit)
    created.addEventListener("timeupdate", onTimeUpdate)
    element = created
    return created
  }

  function seekTo(seconds: number) {
    if (!element || !loaded) return
    const duration = element.duration
    const ceiling =
      Number.isFinite(duration) && duration > 0 ? duration : Infinity
    element.currentTime = Math.min(
      loaded.offset + Math.max(seconds, 0),
      ceiling,
    )
  }

  function begin() {
    const target = audio()
    if (loaded?.bounds && target.paused) {
      const time = target.currentTime - loaded.offset
      if (
        time < loaded.bounds.start - END_MARGIN ||
        time >= loaded.bounds.end - END_MARGIN
      ) {
        seekTo(loaded.bounds.start)
      }
    }
    if (target.paused) target.play().then(emit, emit)
    emit()
  }

  async function load(clips: Clip[], next: number) {
    const clip = clips[next]
    if (!clip) return
    const token = ++request
    const resolved = await resolve(clip).catch(() => null)
    if (token !== request || !resolved) return

    const target = audio()
    const sameFile = loaded?.url === resolved.url
    queue = clips
    index = next
    loaded = {
      ...resolved,
      clip,
      bounds:
        clip.end === undefined
          ? null
          : { start: clip.start ?? 0, end: clip.end },
    }
    if (!sameFile) {
      target.src = resolved.url
      target.load()
    }
    target.playbackRate = rate
    seekTo(clip.start ?? 0)
    begin()
  }

  function toggle() {
    if (!element || !loaded) return
    if (element.paused) {
      begin()
    } else {
      element.pause()
    }
  }

  function seek(seconds: number) {
    if (!loaded) return
    const bounds = loaded.bounds
    seekTo(
      bounds ? Math.min(Math.max(seconds, bounds.start), bounds.end) : seconds,
    )
    emit()
  }

  function forget() {
    request++
    queue = []
    index = 0
    loaded = null
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => snapshot,
    play(clip) {
      if (loaded && clipKey(loaded.clip) === clipKey(clip)) {
        toggle()
        return
      }
      void load([clip], 0)
    },
    playAll(clips) {
      void load(clips, 0)
    },
    toggle,
    seek,
    skip(delta) {
      seek(snapshot.currentTime + delta)
    },
    wholeFile() {
      if (!loaded) return
      loaded = { ...loaded, bounds: null }
      emit()
    },
    stop() {
      forget()
      if (element) {
        element.pause()
        element.currentTime = 0
      }
      emit()
    },
    setRate(next) {
      rate = next
      if (element) element.playbackRate = next
      emit()
    },
    destroy() {
      forget()
      if (element) {
        for (const type of STATE_EVENTS) element.removeEventListener(type, emit)
        element.removeEventListener("timeupdate", onTimeUpdate)
        element.pause()
        element.removeAttribute("src")
        element.load()
        element = null
      }
      emit()
    },
  }
}
