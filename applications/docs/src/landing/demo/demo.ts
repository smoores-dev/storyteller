import { BOOKS, type Book, bookFile } from "./books"
import { find } from "./dom"
import { clamp } from "./math"
import { motion } from "./motion"
import { type PagedText, createPagedText } from "./pagedText"
import { createPlayer } from "./player"
import type { Poses, View } from "./poses"
import {
  MODES,
  type Mode,
  PLACES,
  type PartId,
  type Place,
  type SceneId,
} from "./scenes"
import { createScrollingText } from "./scrollingText"
import { type Part, createStage } from "./stage"
import { type Chapter, type Word, loadChapter } from "./story"
import { createSyncFigure } from "./syncFigure"
import type { Look } from "./words"

export interface DemoState {
  book: Book
  chosenBook: Book
  changingBook: boolean
  mode: Mode
  way: Mode
  place: Place
  scene: SceneId
  resting: boolean
  settled: SceneId[]
  heard: boolean
  playing: boolean
  loading: boolean
  muted: boolean
  moving: boolean
  seconds: number
  length: number
  phonePage: string
  ereaderPage: string
}

export type Demo = ReturnType<typeof createDemo>

type Tour = "phone" | "places"

type TextPart = "open" | "phone" | "ereader" | "watch" | "tv" | "browser"

const FADE_TIME = 140
const SKIP = 15
const SWIPE = 44
const LOOKS_ON_BLACK: Partial<Record<Look, Look>> = {
  lit: "bright",
  ahead: "half",
}

export const initialState: DemoState = {
  book: BOOKS[0],
  chosenBook: BOOKS[0],
  changingBook: false,
  mode: "both",
  way: "both",
  place: "ereader",
  scene: "open",
  resting: false,
  settled: [],
  heard: false,
  playing: false,
  loading: false,
  muted: false,
  moving: false,
  seconds: 0,
  length: 0,
  phonePage: "",
  ereaderPage: "",
}

export const isTouring = (
  { settled, playing, loading }: DemoState,
  tour: Tour,
) =>
  motion.on &&
  !settled.includes(tour) &&
  !(tour === "phone" && (playing || loading))

const after = <T>(list: readonly T[], item: T) =>
  list[(list.indexOf(item) + 1) % list.length]

export function createDemo(
  root: HTMLElement,
  {
    chapter: firstChapter,
    signal,
    onChange,
  }: {
    chapter: Chapter
    signal: AbortSignal
    onChange: (state: DemoState) => void
  },
) {
  const demo = find(root, ".demo")
  const layerOf = (part: PartId) => find(demo, `[data-layer="${part}"]`)

  const { book: firstBook } = firstChapter.story
  const state = { ...initialState, book: firstBook, chosenBook: firstBook }
  const update = (change: Partial<DemoState>) => {
    const keys = Object.keys(change) as (keyof DemoState)[]
    if (keys.some((key) => state[key] !== change[key])) {
      Object.assign(state, change)
      onChange({ ...state })
    }
  }

  let chapter = firstChapter
  const soundOf = ({ story }: Chapter) => ({
    story,
    sound: bookFile(story.book, "sound.mp3"),
  })
  const player = createPlayer(soundOf(chapter), signal)

  const isCurrent = (word: Word) => word.sentence === player.state.sentence
  const isSaid = (word: Word) => word.index <= player.state.word
  const lookIn = (mode: Mode, word: Word): Look => {
    if (mode === "read") {
      return ""
    }

    if (!isCurrent(word)) {
      return state.moving ? "dim" : ""
    }

    return state.moving && !isSaid(word) ? "ahead" : "lit"
  }

  const lookOnBlack = (word: Word) =>
    LOOKS_ON_BLACK[lookIn("both", word)] ?? "faint"

  const texts = {
    open: createPagedText(layerOf("open"), {
      demo,
      look: (word) => lookIn(state.mode, word),
    }),
    phone: createPagedText(layerOf("phone"), {
      demo,
      look: (word) => lookIn(state.way, word),
    }),
    ereader: createPagedText(layerOf("ereader"), { demo, look: () => "page" }),
    browser: createPagedText(layerOf("browser"), {
      demo,
      look: (word) => lookIn("both", word),
    }),
    watch: createScrollingText(layerOf("watch"), { demo, look: lookOnBlack }),
    tv: createScrollingText(layerOf("tv"), { demo, look: lookOnBlack }),
  }
  const visibleTexts = new Set<TextPart>()

  const figure = createSyncFigure(layerOf("sync"), {
    demo,
    player,
    signal,
    onJoined: (joined) => stage.arrange({ joined }),
  })

  const modeOf = (part: PartId | SceneId | null): Mode => {
    if (part === "open") {
      return state.mode
    }

    return part === "phone" ? state.way : "both"
  }

  const placePhoneCover = () => {
    const phone = layerOf("phone")
    const cover = find(phone, ".cover-art")
    const bar = find(phone, ".mini-player")
    const spot = find(bar, ".cover-spot")
    const x = bar.offsetLeft + spot.offsetLeft - cover.offsetLeft
    const y = bar.offsetTop + spot.offsetTop - cover.offsetTop
    const scale = spot.offsetWidth / cover.offsetWidth
    cover.style.setProperty(
      "--in-bar",
      `translate(${x}px,${y}px) scale(${scale.toFixed(4)})`,
    )
  }

  const textPart = (id: TextPart): Part => {
    const show = () => {
      visibleTexts.add(id)
      texts[id].follow(player.state)
      showPages()
    }

    return {
      id,
      layer: layerOf(id),
      prepare: show,
      layout() {
        texts[id].measure(player.state)
        if (id === "phone") {
          placePhoneCover()
        }
      },
      spots: () => (modeOf(id) === "listen" ? null : texts[id].spots()),
      arrive() {
        show()
        const text = texts[id]
        const quiet = id === "ereader" || modeOf(id) === "read"
        if (quiet && "markPlace" in text) {
          text.markPlace()
        }
      },
      leave: () => visibleTexts.delete(id),
    }
  }

  const picture = (id: PartId): Part => ({
    id,
    layer: layerOf(id),
    slides: true,
  })

  const showPages = () => {
    const pageOf = ({ page, pages }: PagedText) => `${page + 1} of ${pages}`
    update({
      phonePage: pageOf(texts.phone),
      ereaderPage: pageOf(texts.ereader),
    })
  }

  const stage = createStage(root, {
    book: firstBook,
    signal,
    scenes: [
      { id: "open", parts: [textPart("open")] },
      {
        id: "sync",
        parts: [
          {
            ...figure,
            id: "sync",
            layer: layerOf("sync"),
            layout: (poses: Poses, view: View) =>
              figure.layout(poses.sync.rowsTop, view),
          },
        ],
      },
      { id: "phone", tinted: true, parts: [textPart("phone")] },
      {
        id: "places",
        tinted: true,
        parts: [
          textPart("ereader"),
          textPart("watch"),
          textPart("tv"),
          textPart("browser"),
        ],
      },
      { id: "library", parts: [picture("library")] },
      { id: "covers", parts: [picture("covers")] },
      { id: "shelf", parts: [picture("shelf")] },
      { id: "report", parts: [picture("report")] },
      { id: "invite", parts: [picture("invite")] },
      { id: "apps", parts: [picture("apps")] },
      { id: "setup", parts: [picture("setup")] },
    ],
    onScene(scene) {
      update(scene ? { scene, resting: true } : { resting: false })
      startPreview()
    },
    onPlace: (place) => update({ place }),
  })

  let touched = false
  let previewing = false
  let previewFrame = 0
  let previewTime = 0
  let previewStart = 0

  const canPreview = () => {
    if (state.heard || state.playing || state.loading || document.hidden) {
      return false
    }

    if (stage.scene === "open") {
      return motion.on && !touched && state.mode === "both"
    }

    if (stage.scene === "phone") {
      return isTouring(state, "phone") && state.way !== "read"
    }

    return (
      stage.scene === "places" &&
      isTouring(state, "places") &&
      stage.place !== "ereader"
    )
  }

  const preview = (time: number) => {
    if (!canPreview()) {
      previewing = false
      update({ moving: player.state.playing })
      return
    }

    const { end, sentences } = chapter.story
    const elapsed = clamp((time - previewTime) / 1000, 0, 0.1)
    let next = player.state.time + elapsed
    previewTime = time

    if (stage.scene === "open") {
      const last = Math.min(previewStart + 2, sentences.length - 1)
      if (next > sentences[last].end + 0.6) {
        next = previewStart > 0 ? sentences[previewStart].start : 0
      }
    } else if (next >= end) {
      next = 0
    }

    player.preview(next)
    previewFrame = requestAnimationFrame(preview)
  }

  const startPreview = () => {
    if (previewing || !canPreview()) {
      return
    }

    if (stage.scene === "open") {
      previewStart = player.state.sentence
    }

    previewing = true
    previewTime = performance.now()
    previewFrame = requestAnimationFrame(preview)
    update({ moving: true })
  }

  const settle = (scene: SceneId | null) => {
    if (scene && !state.settled.includes(scene)) {
      update({ settled: [...state.settled, scene] })
    }
  }

  const takeOver = () => {
    touched = true
    settle(stage.scene)
  }

  const setWay = (way: Mode) => {
    if (way === state.way) {
      return
    }

    update({ way })
    stage.arrange({ way })
    if (way === "read") {
      texts.phone.markPlace()
    }

    startPreview()
  }

  const setMode = (mode: Mode) => {
    if (mode !== state.mode) {
      update({ mode })
      stage.arrange({ mode })
      if (mode === "read") {
        player.pause()
        texts.open.markPlace()
      }
    }

    setWay(mode)
  }

  const chooseMode = (mode: Mode) => {
    const again = mode === state.mode
    takeOver()
    setMode(mode)
    if (mode === "read") {
      return
    }

    if (!player.state.playing) {
      void player.play()
    } else if (again) {
      player.pause()
    }
  }

  const readFrom = (part: PartId) => {
    takeOver()
    if (part === "phone") {
      setMode(state.way)
    } else if (state.mode === "read" && part !== "open") {
      setMode("both")
    }
  }

  const leaveReading = () => {
    const reading = stage.scene === "phone" && state.way === "read"
    if (state.mode === "read" || reading) {
      setMode("both")
    }
  }

  const forward = () => (state.book.rightToLeft ? -1 : 1)

  const turnPage = (text: PagedText, pages: number) => {
    if (text.turn(pages)) {
      player.seek(text.firstWord().start)
    }
  }

  const step = (direction: 1 | -1) => {
    takeOver()
    const { time, sentence } = player.state
    const { sentences } = chapter.story
    if (state.mode === "read") {
      turnPage(texts.open, direction * forward())
      return
    }

    if (state.mode === "listen") {
      player.seek(time + direction * SKIP)
      return
    }

    const onward = direction * forward()
    const restart = onward < 0 && time - sentences[sentence].start > 2
    const next = clamp(sentence + onward, 0, sentences.length - 1)
    player.seek(sentences[restart ? sentence : next].start)
  }

  const lastTimes = new Map<Book, number>()
  let requests = 0

  const fill = () => {
    for (const text of Object.values(texts)) {
      text.fill(chapter.story)
    }

    figure.fill(chapter)
  }

  const openBook = async (book: Book) => {
    const request = ++requests
    const isOutdated = () => signal.aborted || request !== requests
    update({ chosenBook: book })
    if (book === state.book) {
      return
    }

    const next = await loadChapter(book).catch(() => null)
    if (isOutdated()) {
      return
    }

    if (!next) {
      update({ chosenBook: state.book })
      return
    }

    if (motion.on) {
      update({ changingBook: true })
      await new Promise((resolve) => setTimeout(resolve, FADE_TIME))
      if (isOutdated()) {
        return
      }
    }

    const wasPlaying = player.state.playing || player.state.loading
    lastTimes.set(state.book, player.state.time)
    chapter = next
    player.open(soundOf(chapter), lastTimes.get(book) ?? 0)
    update({ book, length: Math.floor(chapter.story.end) })
    fill()
    stage.openBook(book)
    player.update()
    previewStart = player.state.sentence
    update({ changingBook: false })
    if (wasPlaying) {
      void player.play()
    } else {
      startPreview()
    }
  }

  const listenToTexts = () => {
    for (const id of ["open", "phone", "watch", "tv", "browser"] as const) {
      const { view } = texts[id]
      view.addEventListener(
        "click",
        (event) => {
          const text = texts[id]
          if (modeOf(id) === "read" && "turn" in text) {
            const { left, width } = view.getBoundingClientRect()
            const across = (event.clientX - left) / width
            readFrom(id)
            if (across < 0.3) {
              turnPage(text, -forward())
            } else if (across > 0.7) {
              turnPage(text, forward())
            }

            return
          }

          const sentence = (event.target as Element).closest<HTMLElement>(".s")
          if (sentence) {
            readFrom(id)
            const { start } =
              chapter.story.sentences[Number(sentence.dataset.sentence)]
            player.seek(start)
            if (!player.state.playing) {
              void player.play()
            }
          }
        },
        { signal },
      )
    }

    let touch = { x: 0, y: 0 }
    texts.open.view.addEventListener(
      "touchstart",
      ({ changedTouches: [{ clientX, clientY }] }) => {
        touch = { x: clientX, y: clientY }
      },
      { passive: true, signal },
    )
    texts.open.view.addEventListener(
      "touchend",
      ({ changedTouches: [{ clientX, clientY }] }) => {
        const x = clientX - touch.x
        const y = clientY - touch.y
        if (Math.abs(x) >= SWIPE && Math.abs(x) >= Math.abs(y) * 1.6) {
          step(x < 0 ? 1 : -1)
        }
      },
      { passive: true, signal },
    )
    layerOf("open").addEventListener(
      "keydown",
      (event) => {
        const direction = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
        const held = event.altKey || event.metaKey || event.ctrlKey
        if (!direction || held || event.target instanceof HTMLInputElement) {
          return
        }

        event.preventDefault()
        step(direction as 1 | -1)
      },
      { signal },
    )
  }

  const listenToBooks = () => {
    const flip = (selector: string, own: Mode, other: Mode) => {
      find(demo, selector).addEventListener(
        "click",
        () => chooseMode(modeOf(stage.scene) === own ? other : own),
        { signal },
      )
    }

    flip(".slab.ebook", "read", "listen")
    flip(".slab.audiobook", "listen", "read")
  }

  const followSize = () => {
    const measure = () => `${demo.clientWidth} ${demo.clientHeight}`
    let size = measure()
    let frame = 0

    const observer = new ResizeObserver(() => {
      if (measure() === size) {
        stage.placeSteps()
        return
      }

      size = measure()
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(stage.layout)
    })

    observer.observe(demo)
    observer.observe(find(root, ".steps"))
    addEventListener("resize", () => stage.placeSteps(), { signal })
    signal.addEventListener("abort", () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    })
  }

  const followMotion = () => {
    const stopWatching = motion.watch(() => {
      if (!motion.on && !touched && !state.heard) {
        player.preview(0)
      }

      stage.layout()
      startPreview()
    })
    signal.addEventListener("abort", stopWatching)
  }

  fill()
  stage.layout()
  player.watch((now) => {
    for (const id of visibleTexts) {
      texts[id].follow(now, true)
    }

    figure.follow(now)
    showPages()
    demo.style.setProperty("--done", (now.time / chapter.story.end).toFixed(4))
    update({
      seconds: Math.round(now.time),
      length: Math.floor(chapter.story.end),
      playing: now.playing,
      loading: now.loading,
      muted: now.muted,
      heard: state.heard || now.playing,
      moving: now.playing || previewing,
    })
  })

  listenToTexts()
  listenToBooks()
  followSize()
  followMotion()
  document.addEventListener("visibilitychange", startPreview, { signal })
  signal.addEventListener("abort", () => cancelAnimationFrame(previewFrame))
  startPreview()

  return {
    chooseMode,
    openBook,
    step,
    resizeSetup: stage.resizeSetup,
    chooseWay(way: Mode) {
      settle("phone")
      chooseMode(way)
    },
    choosePlace(place: Place) {
      settle("places")
      stage.showPlace(place)
    },
    showNextWay: () => setWay(after(MODES, state.way)),
    showNextPlace: () => stage.showPlace(after(PLACES, stage.place)),
    turnPhonePage: () => turnPage(texts.phone, forward()),
    prepareBook(book: Book) {
      loadChapter(book).catch(() => null)
    },
    togglePlay(part?: PartId) {
      if (part) {
        readFrom(part)
      }

      leaveReading()
      player.toggle()
    },
    toggleSound() {
      if (state.heard) {
        player.mute(!player.state.muted)
        return
      }

      leaveReading()
      void player.play()
    },
    hearSync() {
      takeOver()
      leaveReading()
      if (player.state.playing) {
        player.pause()
        return
      }

      player.mute(false)
      void player.play()
    },
    replaySync() {
      player.pause()
      figure.replay()
    },
    turnEreader(direction: 1 | -1) {
      takeOver()
      turnPage(texts.ereader, direction * forward())
    },
    skip(seconds: number, part: PartId) {
      readFrom(part)
      player.seek(player.state.time + seconds)
    },
    seek(time: number, part: PartId) {
      readFrom(part)
      player.seek(time)
    },
    changeTextSize() {
      const { dataset } = layerOf("open")
      dataset.size =
        { small: "medium", large: "small" }[dataset.size ?? ""] ?? "large"
      texts.open.measure(player.state)
    },
  }
}
