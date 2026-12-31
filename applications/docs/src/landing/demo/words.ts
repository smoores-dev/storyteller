import { directionOf } from "./books"
import type { PlayerState } from "./player"
import type { Story, Word } from "./story"

export type Look =
  | ""
  | "lit"
  | "ahead"
  | "dim"
  | "page"
  | "bright"
  | "half"
  | "faint"

export interface Spot {
  element: HTMLElement
  text: string
  italic: boolean
  centered: boolean
  size: number
  x: number
  y: number
  look: Look
}

export type Spots = Map<number, Spot>

const TURNED_WHEN_VERTICAL = /[ー—…・「」『』《》（）]/

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`)

function writeWord(word: Word, last: boolean) {
  const text = escape(word.text.trimEnd())
  const space = !last && word.text !== word.text.trimEnd() ? " " : ""
  return `<span class="w">${word.italic ? `<em>${text}</em>` : text}</span>${space}`
}

function writeSentence(words: Word[], readings: boolean) {
  let html = ""
  let left = 0
  let reading = ""

  for (const [i, word] of words.entries()) {
    if (readings && word.reading) {
      html += '<span class="reading">'
      left = word.reading.words
      reading = word.reading.text
    }

    html += writeWord(word, i === words.length - 1)
    if (left > 0) {
      left--
      if (left === 0) {
        html += `<span class="above" aria-hidden="true">${reading}</span></span>`
      }
    }
  }

  return html
}

export function writeStory(
  flow: HTMLElement,
  story: Story,
  { readings }: { readings: boolean },
) {
  const { book, sentences } = story
  const gap = book.vertical ? "" : " "
  let html = `<h3>${book.chapter}</h3>`

  for (const { index, startsParagraph, words } of sentences) {
    if (startsParagraph) {
      html += index > 0 ? "</p><p>" : "<p>"
    }

    html += `<span class="s" data-sentence="${index}">${writeSentence(words, readings)}</span>${gap}`
  }

  flow.lang = book.lang
  flow.dir = directionOf(book)
  flow.innerHTML = `${html}</p>`
  return {
    words: [...flow.querySelectorAll<HTMLElement>(".w")],
    sentences: [...flow.querySelectorAll<HTMLElement>(".s")],
  }
}

export function createHighlight(
  story: Story,
  { words, sentences }: ReturnType<typeof writeStory>,
) {
  let sentence = -1
  let word = -1
  let start = 0

  return {
    get sentence() {
      return sentence
    },
    follow(state: PlayerState) {
      if (state.word === word) {
        return
      }

      const said = words.slice(start, word + 1)
      if (state.sentence !== sentence) {
        said.forEach((element) => element.classList.remove("said"))
        sentences[sentence]?.classList.remove("now")
        sentences[state.sentence].classList.add("now")
        sentence = state.sentence
        start = story.sentences[sentence].words[0].index
        word = start - 1
      }

      const from = Math.min(word, state.word) + 1
      const to = Math.max(word, state.word) + 1
      for (const element of words.slice(from, to)) {
        element.classList.toggle("said", state.word > word)
      }

      word = state.word
    },
  }
}

export const canFly = (word: Word, { vertical }: { vertical: boolean }) =>
  !vertical || (!word.punctuation && !TURNED_WHEN_VERTICAL.test(word.text))

export function locate(
  box: DOMRect,
  origin: DOMRect,
  { vertical }: { vertical: boolean },
) {
  return {
    centered: vertical,
    x: (vertical ? box.left + box.width / 2 : box.left) - origin.left,
    y: (vertical ? box.top + box.height / 2 : box.top) - origin.top,
  }
}
