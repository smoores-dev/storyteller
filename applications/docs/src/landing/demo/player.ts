import { clamp } from "./math"
import type { Story } from "./story"

export interface PlayerState {
  time: number
  word: number
  sentence: number
  playing: boolean
  loading: boolean
  muted: boolean
}

type Listener = (state: Readonly<PlayerState>) => void

export type Player = ReturnType<typeof createPlayer>

const TAIL = 0.4

function wordAt(story: Story, time: number) {
  let low = 0
  let high = story.words.length - 1

  while (low < high) {
    const middle = (low + high + 1) >> 1
    if (story.words[middle].start <= time) {
      low = middle
    } else {
      high = middle - 1
    }
  }

  return story.words[low]
}

export function createPlayer(
  first: { story: Story; sound: string },
  signal: AbortSignal,
) {
  const audio = new Audio()
  audio.preload = "none"
  audio.src = first.sound

  const listeners = new Set<Listener>()
  const state: PlayerState = {
    time: 0,
    word: 0,
    sentence: 0,
    playing: false,
    loading: false,
    muted: false,
  }

  let { story } = first
  let frame = 0
  let attempts = 0

  const update = () => {
    const word = wordAt(story, state.time)
    state.word = word.index
    state.sentence = word.sentence
    listeners.forEach((listener) => listener(state))
  }

  const follow = () => {
    if (!state.playing) {
      return
    }

    state.time = audio.currentTime
    if (state.time >= story.end + TAIL) {
      state.time = 0
      pause()
      return
    }

    update()
    frame = requestAnimationFrame(follow)
  }

  const startFollowing = () => {
    state.playing = true
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(follow)
  }

  const durationKnown = () =>
    audio.readyState >= HTMLMediaElement.HAVE_METADATA
      ? null
      : new Promise((resolve) => {
          audio.addEventListener("loadedmetadata", resolve, { once: true })
        })

  const play = async () => {
    const attempt = ++attempts
    state.loading = true
    update()

    try {
      const started = audio.play()
      await Promise.race([durationKnown(), started])
      if (attempt !== attempts) {
        return
      }

      if (Math.abs(audio.currentTime - state.time) > 0.05) {
        audio.currentTime = state.time
      }

      await started
      if (attempt === attempts) {
        startFollowing()
      }
    } catch {
      state.playing = false
    } finally {
      if (attempt === attempts) {
        state.loading = false
        update()
      }
    }
  }

  const pause = () => {
    attempts++
    state.loading = false
    state.playing = false
    audio.pause()
    update()
  }

  audio.addEventListener(
    "pause",
    () => {
      if (state.playing) {
        state.playing = false
        update()
      }
    },
    { signal },
  )
  audio.addEventListener(
    "play",
    () => {
      if (!state.loading && !state.playing) {
        startFollowing()
      }
    },
    { signal },
  )
  signal.addEventListener("abort", () => {
    cancelAnimationFrame(frame)
    listeners.clear()
    audio.pause()
    audio.removeAttribute("src")
    audio.load()
  })

  return {
    state: state as Readonly<PlayerState>,
    play,
    pause,
    toggle() {
      if (state.playing || state.loading) {
        pause()
      } else {
        void play()
      }
    },
    mute(muted: boolean) {
      audio.muted = muted
      state.muted = muted
      update()
    },
    seek(time: number) {
      state.time = clamp(time, 0, story.end)
      if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
        audio.currentTime = state.time
      }

      update()
    },
    preview(time: number) {
      if (!state.playing && !state.loading) {
        state.time = clamp(time, 0, story.end)
        update()
      }
    },
    open(next: { story: Story; sound: string }, time: number) {
      attempts++
      cancelAnimationFrame(frame)
      state.playing = false
      state.loading = false
      state.time = time
      story = next.story
      audio.pause()
      audio.src = next.sound
      const word = wordAt(story, time)
      state.word = word.index
      state.sentence = word.sentence
    },
    update,
    watch(listener: Listener) {
      listeners.add(listener)
      listener(state)
    },
  }
}
