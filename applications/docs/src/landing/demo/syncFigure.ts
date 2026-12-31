import { directionOf } from "./books"
import { find } from "./dom"
import { clamp, easeInOut } from "./math"
import { motion } from "./motion"
import type { Player, PlayerState } from "./player"
import type { View } from "./poses"
import type { Chapter, Word } from "./story"
import { splitIntoRows } from "./syncLayout"
import { type Metrics, type SyncRow, buildRow, measureRows } from "./syncRows"
import { type Spots, canFly, locate } from "./words"

const HEARING_SPEED = 3
const WAIT_BEFORE = 260
const WAIT_BETWEEN = 420
const MOVE_TIME = 560
const WORD_DELAY = 60
const LONGEST_SPREAD = 1500
const LONGEST_FRAME = 50

export function createSyncFigure(
  figure: HTMLElement,
  {
    demo,
    player,
    signal,
    onJoined,
  }: {
    demo: HTMLElement
    player: Player
    signal: AbortSignal
    onJoined: (joined: boolean) => void
  },
) {
  let chapter: Chapter
  let metrics: Metrics
  let plan: Word[][] = []
  let rows: SyncRow[] = []
  let first = -1
  let clock = 0
  let joined = false
  let visible = false
  let litGroup = -1
  let frame = 0
  let last = 0

  const lengthOf = (row: SyncRow) => row.end - row.start

  const draw = (time: number) => {
    const onward = figure.dir === "rtl" ? -1 : 1
    const seconds = rows.reduce((sum, row) => sum + lengthOf(row), 0)
    const wordCount = rows.reduce((sum, row) => sum + row.words.length, 0)
    const wordDelay = Math.min(WORD_DELAY, LONGEST_SPREAD / wordCount)
    const hearing = (seconds / HEARING_SPEED) * 1000
    const moving = WAIT_BEFORE + hearing + WAIT_BETWEEN
    const end = moving + wordCount * wordDelay + MOVE_TIME

    const movedBy = (order: number) =>
      easeInOut(clamp((time - moving - order * wordDelay) / MOVE_TIME))
    const listening = time > WAIT_BEFORE && time < WAIT_BEFORE + hearing
    let heard = clamp((time - WAIT_BEFORE) / hearing) * seconds

    for (const row of rows) {
      const inRow = clamp(heard, 0, lengthOf(row))
      const x = inRow * metrics.pixelsPerSecond
      const here = listening && heard > 0 && heard < lengthOf(row)
      heard -= lengthOf(row)

      row.matched.setAttribute("width", x.toFixed(1))
      row.needle.style.transform = `translateX(${(x * onward).toFixed(1)}px)`
      row.needle.style.opacity = here ? "1" : "0"
      for (const letter of row.letters) {
        letter.element.classList.toggle("on", x > 0 && letter.x <= x)
      }

      for (const word of row.words) {
        const moved = movedBy(word.order)
        const left = word.looseX + (word.x - word.looseX) * moved
        const up = Math.sin(moved * Math.PI) * -7 - (1 - moved) * 5
        word.element.style.transform = `translate3d(${(left * onward).toFixed(1)}px,${up.toFixed(1)}px,0)`
      }

      for (const match of row.matches) {
        const amount = clamp((movedBy(match.lastWord) - 0.55) / 0.45)
        match.element.style.opacity = amount.toFixed(3)
      }
    }

    if (joined !== time >= end) {
      joined = time >= end
      onJoined(joined)
    }

    return time < end
  }

  const build = (from: number) => {
    let order = 0
    first = from
    rows = plan.slice(from, from + metrics.rowCount).map((words, i) => {
      const row = buildRow(
        words,
        {
          index: i,
          firstOrder: order,
          nextStart: plan[from + i + 1]?.[0].start ?? Infinity,
        },
        chapter.recording,
        metrics,
      )

      row.element.style.transform = `translateY(${i * metrics.rowHeight}px)`
      order += words.length
      return row
    })

    litGroup = -1
    figure.replaceChildren(...rows.map((row) => row.element))
    draw(clock)
  }

  const rowOf = (word: number) =>
    plan.findIndex((row) => row[row.length - 1].index >= word)

  const showRowsFor = ({ word, sentence }: PlayerState) => {
    const { rowCount } = metrics
    const current = rowOf(word)
    if (first !== -1 && current >= first && current < first + rowCount) {
      return
    }

    const start = rowOf(chapter.story.sentences[sentence].words[0].index)
    build(
      Math.min(
        current - start < rowCount ? start : current,
        plan.length - rowCount,
      ),
    )
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
  }

  const tick = (time: number) => {
    clock += clamp(time - last, 0, LONGEST_FRAME)
    last = time
    if (draw(clock)) {
      frame = requestAnimationFrame(tick)
    } else {
      frame = 0
      clock = Infinity
    }
  }

  const start = () => {
    stop()
    if (!motion.on || player.state.playing || clock === Infinity) {
      clock = Infinity
      draw(clock)
      return
    }

    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  const follow = (state: PlayerState) => {
    if (!visible) {
      return
    }

    if (state.playing) {
      if (clock !== Infinity) {
        stop()
        clock = Infinity
        draw(clock)
      }

      showRowsFor(state)
    }

    const group = state.playing ? chapter.story.words[state.word].group : -1
    for (const row of rows) {
      const played = state.playing
        ? clamp(state.time - row.start, 0, lengthOf(row))
        : 0
      row.played.setAttribute(
        "width",
        (played * metrics.pixelsPerSecond).toFixed(1),
      )

      if (group === litGroup) {
        continue
      }

      for (const { element, word } of row.words) {
        element.classList.toggle("now", word.group === group)
      }

      for (const match of row.matches) {
        match.element.classList.toggle("now", match.group === group)
      }
    }

    litGroup = group
  }

  signal.addEventListener("abort", stop)

  return {
    get joined() {
      return joined
    },
    follow,
    fill(next: Chapter) {
      chapter = next
      first = -1
      clock = clock === Infinity ? Infinity : 0
      figure.lang = next.story.book.lang
      figure.dir = directionOf(next.story.book)
      figure.classList.toggle("han", next.story.book.vertical)
    },
    replay() {
      clock = 0
      draw(clock)
      start()
    },
    layout(top: number, view: View) {
      const { story } = chapter
      metrics = measureRows(figure, story, { view, top })
      plan = story.sentences.flatMap(({ words }) =>
        splitIntoRows(words, {
          seconds: metrics.width / metrics.pixelsPerSecond - 0.12,
          width: metrics.width,
          space: metrics.space,
          fewest: story.book.vertical ? 4 : 2,
          widthOf: metrics.widthOf,
        }),
      )

      figure.style.top = `${top}px`
      figure.style.width = `${metrics.width}px`
      figure.style.height = `${metrics.rowCount * metrics.rowHeight}px`
      first = -1
      showRowsFor(player.state)
    },
    prepare(arriving: boolean, direction: 1 | -1) {
      visible = true
      stop()
      if (!arriving) {
        return
      }

      const finished = direction < 0 || player.state.playing || !motion.on
      clock = finished ? Infinity : 0
      first = -1
      showRowsFor(player.state)
    },
    arrive() {
      visible = true
      start()
      follow(player.state)
    },
    leave() {
      if (visible) {
        stop()
        visible = false
      }
    },
    spots(): Spots {
      const origin = demo.getBoundingClientRect()
      const { book } = chapter.story
      const spots: Spots = new Map()

      for (const { element, word } of rows.flatMap((row) => row.words)) {
        const [rect] = find(element, "b").getClientRects()
        if (canFly(word, book)) {
          spots.set(word.index, {
            element,
            text: word.text.trim(),
            italic: word.italic,
            size: metrics.fontSize,
            look: "",
            ...locate(rect, origin, book),
          })
        }
      }

      return spots
    },
  }
}
