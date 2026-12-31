import type { Book } from "./books"
import { find, findAll } from "./dom"
import { clamp } from "./math"
import { type Layout, type View, isRoomy } from "./poses"
import type { Recording, Story, Word } from "./story"
import { spreadOut, wavePath } from "./syncLayout"

export interface Metrics {
  width: number
  fontSize: number
  letterSize: number
  letterWidth: number
  waveTop: number
  waveHeight: number
  lettersTop: number
  rowHeight: number
  rowCount: number
  pixelsPerSecond: number
  space: number
  widthOf: (word: Word) => number
}

export type SyncRow = ReturnType<typeof buildRow>

const SCRIPTS = {
  latin: {
    large: { fontSize: 22, letterSize: 12.5 },
    small: { fontSize: 17, letterSize: 10.5 },
    letterWidth: 0.602,
  },
  han: {
    large: { fontSize: 24, letterSize: 14 },
    small: { fontSize: 18, letterSize: 11.5 },
    letterWidth: 1.04,
  },
  arabic: {
    large: { fontSize: 22, letterSize: 15 },
    small: { fontSize: 17, letterSize: 12 },
    letterWidth: 0.84,
  },
}

const SPACING: Record<
  Layout,
  { waveGap: number; waveHeight: number; rowGap: number }
> = {
  desktop: { waveGap: 8, waveHeight: 56, rowGap: 30 },
  tablet: { waveGap: 8, waveHeight: 56, rowGap: 30 },
  low: { waveGap: 8, waveHeight: 36, rowGap: 20 },
  phone: { waveGap: 5, waveHeight: 26, rowGap: 11 },
}

const SECONDS_PER_ROW: Record<string, { large: number; small: number }> = {
  en: { large: 2.35, small: 2.12 },
  de: { large: 2.45, small: 2.2 },
  es: { large: 2.35, small: 2.12 },
  ja: { large: 2.85, small: 2.85 },
  "zh-Hant": { large: 3.1, small: 3.1 },
  he: { large: 3.6, small: 3.2 },
  ar: { large: 4.3, small: 3.5 },
}

const FEWEST_EMS_PER_SECOND: Record<string, number> = {
  en: 9.4,
  de: 8.6,
  es: 9.4,
  ja: 8.6,
  "zh-Hant": 7.4,
  he: 5.2,
  ar: 4.4,
}

function scriptOf({ vertical, lang }: Book) {
  if (vertical) {
    return SCRIPTS.han
  }

  return lang === "ar" ? SCRIPTS.arabic : SCRIPTS.latin
}

const px = (value: number) => `${value.toFixed(1)}px`

function measureWords(figure: HTMLElement, words: Word[]) {
  const ruler = document.createElement("div")
  ruler.className = "word-ruler"

  const write = (text: string, italic = false) => {
    const element = document.createElement("span")
    element.className = italic ? "w it" : "w"
    element.textContent = text
    ruler.append(element)
    return element
  }

  const keyOf = (word: Word) => `${word.italic}${word.text.trim()}`
  const elements = new Map<string, HTMLElement>()
  for (const word of words) {
    if (!elements.has(keyOf(word))) {
      elements.set(keyOf(word), write(word.text.trim(), word.italic))
    }
  }

  const apart = write("n n")
  const together = write("nn")
  figure.append(ruler)

  const widthOf = (element: HTMLElement) =>
    element.getBoundingClientRect().width
  const widths = new Map(
    [...elements].map(([key, element]) => [key, widthOf(element)]),
  )
  const space = widthOf(apart) - widthOf(together)
  ruler.remove()

  return { space, widthOf: (word: Word) => widths.get(keyOf(word)) ?? 0 }
}

export function measureRows(
  figure: HTMLElement,
  { words, book }: Story,
  { view, top }: { view: View; top: number },
): Metrics {
  const roomy = isRoomy(view.layout)
  const size = roomy ? "large" : "small"
  const script = scriptOf(book)
  const { fontSize, letterSize } = script[size]

  figure.style.fontSize = `${fontSize}px`
  const { space, widthOf } = measureWords(figure, words)

  const { waveGap, waveHeight, rowGap } = SPACING[view.layout]
  const waveTop = Math.round(fontSize * 1.2) + waveGap
  const lettersTop = waveTop + waveHeight + 4
  const rowHeight = lettersTop + Math.round(letterSize * 1.4) + rowGap
  const room = view.height - top + (roomy ? 18 : 14)

  return {
    width: view.width,
    fontSize,
    letterSize,
    letterWidth: letterSize * script.letterWidth,
    waveTop,
    waveHeight,
    lettersTop,
    rowHeight,
    rowCount: Math.max(1, Math.floor(room / rowHeight)),
    pixelsPerSecond: Math.max(
      fontSize * FEWEST_EMS_PER_SECOND[book.lang],
      view.width / SECONDS_PER_ROW[book.lang][size],
    ),
    space: book.vertical ? 0 : space,
    widthOf,
  }
}

function placeWords(
  words: Word[],
  {
    start,
    width,
    firstOrder,
  }: {
    start: number
    width: number
    firstOrder: number
  },
  { width: room, pixelsPerSecond, space, widthOf }: Metrics,
) {
  let looseX = 0

  const placed = words.map((word, i) => {
    const own = widthOf(word)
    const until = words[i + 1]?.start ?? word.end + 0.08
    const from = (word.start - start) * pixelsPerSecond
    const to = (until - start) * pixelsPerSecond
    const inset = word.punctuation ? 0 : (to - from - own) / 2
    const item = {
      word,
      order: firstOrder + i,
      width: own,
      from,
      to,
      looseX,
      x: clamp(from + inset, 0, Math.max(0, width - own)),
    }

    looseX += own + space
    return item
  })

  spreadOut(placed, { gap: space, width: room })
  return placed
}

function matchSounds(placed: ReturnType<typeof placeWords>) {
  const matches: {
    group: number
    from: number
    to: number
    lastWord: number
  }[] = []

  for (const { word, from, to, order } of placed) {
    const last = matches[matches.length - 1]
    if (word.punctuation) {
      continue
    }

    if (last?.group === word.group) {
      last.to = to
      last.lastWord = order
    } else {
      matches.push({ group: word.group, from, to, lastWord: order })
    }
  }

  return matches
}

export function buildRow(
  words: Word[],
  {
    index,
    nextStart,
    firstOrder,
  }: { index: number; nextStart: number; firstOrder: number },
  recording: Recording,
  metrics: Metrics,
) {
  const { pixelsPerSecond, waveHeight, waveTop, lettersTop, letterSize } =
    metrics
  const { start } = words[0]
  const end = words[words.length - 1].end + 0.1
  const width = Math.min(metrics.width, (end - start) * pixelsPerSecond)

  const placed = placeWords(words, { start, width, firstOrder }, metrics)
  const matches = matchSounds(placed)
  const letters = recording.letters
    .filter(
      ({ time }) =>
        time >= start - 0.02 && time < Math.min(end, nextStart) - 0.02,
    )
    .map(({ letter, time }) => ({
      letter,
      width: metrics.letterWidth,
      x: clamp(
        (time - start) * pixelsPerSecond - metrics.letterWidth / 2,
        0,
        width,
      ),
    }))
  spreadOut(letters, { gap: 0.6, width })

  const wave = (levels: Uint8Array, height: number) =>
    wavePath(levels, {
      start,
      step: recording.step,
      pixelsPerSecond,
      width,
      middle: waveHeight / 2,
      height,
    })
  const paths = `
    <path class="peak" d="${wave(recording.peak, waveHeight / 2 - 1)}"/>
    <path class="body" d="${wave(recording.rms, waveHeight / 2 - 4)}"/>`
  const revealed = (name: string) => `
    <clipPath id="${name}-${index}">
      <rect class="${name}-part" width="0" height="${waveHeight}"/>
    </clipPath>
    <g class="${name}" clip-path="url(#${name}-${index})">${paths}</g>`

  const element = document.createElement("div")
  element.className = "sound-row"
  element.style.width = px(width)
  element.innerHTML = `
    ${matches.map(({ from, to }) => `<i class="match" style="inset-inline-start:${px(from)};width:${px(Math.max(6, to - from - 2))};height:${px(lettersTop + letterSize * 1.4 + 12)}"></i>`).join("")}
    <svg aria-hidden="true" viewBox="0 0 ${width.toFixed(1)} ${waveHeight}" style="top:${waveTop}px;width:${px(width)};height:${waveHeight}px">
      <g class="recorded">${paths}</g>
      ${revealed("matched")}
      ${revealed("played")}
    </svg>
    <i class="needle" style="top:${waveTop - 4}px;height:${waveHeight + 8}px"></i>
    <div class="heard" style="top:${lettersTop}px;font-size:${letterSize}px">
      ${letters.map(({ letter, x }) => `<span style="inset-inline-start:${px(x)}">${letter}</span>`).join("")}
    </div>
    ${placed.map(({ word }) => `<span class="${word.italic ? "w it" : "w"}"><b>${word.text.trim()}</b></span>`).join("")}`

  const withElements = <T extends object>(items: T[], selector: string) => {
    const elements = findAll(element, selector)
    return items.map((item, i) => ({ ...item, element: elements[i] }))
  }

  return {
    element,
    start,
    end,
    words: withElements(placed, ".w"),
    matches: withElements(matches, ".match"),
    letters: withElements(letters, ".heard span"),
    needle: find(element, ".needle"),
    matched: find<SVGRectElement>(element, ".matched-part"),
    played: find<SVGRectElement>(element, ".played-part"),
  }
}
