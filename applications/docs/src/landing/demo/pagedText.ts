import { find } from "./dom"
import { clamp } from "./math"
import type { PlayerState } from "./player"
import type { Story, Word } from "./story"
import {
  type Look,
  type Spots,
  canFly,
  createHighlight,
  locate,
  writeStory,
} from "./words"

export type PagedText = ReturnType<typeof createPagedText>

const COLUMN_GAP = 60

export function createPagedText(
  layer: HTMLElement,
  { demo, look }: { demo: HTMLElement; look: (word: Word) => Look },
) {
  const view = find(layer, ".view")
  const flow = find(layer, ".flow")

  let story: Story
  let words: HTMLElement[] = []
  let sentences: HTMLElement[] = []
  let pageOf: number[] = [0]
  let page = 0
  let pageWidth = 1
  let fontSize = 16
  let highlight: ReturnType<typeof createHighlight>

  const lastPage = () => pageOf[pageOf.length - 1]

  const showPage = (next: number, turning = false) => {
    page = clamp(next, 0, lastPage())
    layer.classList.toggle("turning", turning)
    const shift = (story.book.rightToLeft ? page : -page) * pageWidth
    flow.style.transform = `translate3d(${shift}px,0,0)`
  }

  const follow = (state: PlayerState, turning = false) => {
    highlight.follow(state)
    if (pageOf[state.word] !== page) {
      showPage(pageOf[state.word], turning)
    }
  }

  const splitAcross = () => {
    const style = getComputedStyle(flow)
    const line = parseFloat(style.lineHeight)
    const width = parseFloat(style.width)
    fontSize = parseFloat(style.fontSize)
    flow.style.height = `${Math.floor((view.clientHeight + 1) / line) * line}px`
    pageWidth = width + COLUMN_GAP

    pageOf = words.map(({ offsetLeft, offsetWidth }) => {
      const middle = offsetLeft + offsetWidth / 2
      const across = story.book.rightToLeft ? width - middle : middle
      return Math.floor(across / pageWidth)
    })
  }

  const splitDownward = () => {
    const style = getComputedStyle(flow)
    fontSize = parseFloat(style.fontSize)
    const line = Math.round(parseFloat(style.lineHeight))
    const width = view.clientWidth
    const lines = Math.max(1, Math.floor((width + 2) / line))
    const side = Math.max(0, (width - lines * line) / 2)
    const characters = Math.floor((view.clientHeight + 1) / fontSize)

    pageWidth = lines * line
    flow.style.lineHeight = `${line}px`
    find(flow, "h3").style.lineHeight = `${line * 2}px`
    flow.style.height = `${characters * fontSize}px`
    flow.style.right = `${side}px`
    view.style.clipPath = `inset(-6px ${side - fontSize * 0.15}px -6px ${side + fontSize * 0.3}px)`

    const box = flow.getBoundingClientRect()
    const scale = box.width / flow.offsetWidth
    pageOf = words.map((word) => {
      const [first] = word.getClientRects()
      const middle = (first.left + first.right) / 2
      return Math.floor((box.right - middle) / scale / pageWidth)
    })
  }

  return {
    view,
    get page() {
      return page
    },
    get pages() {
      return lastPage() + 1
    },
    fill(next: Story) {
      story = next
      layer.classList.toggle("vertical", story.book.vertical)
      const written = writeStory(flow, story, { readings: true })
      ;({ words, sentences } = written)
      highlight = createHighlight(story, written)
      pageOf = words.map(() => 0)
      page = 0
    },
    measure(state: PlayerState) {
      flow.style.cssText = ""
      view.style.clipPath = ""
      find(flow, "h3").style.lineHeight = ""
      if (story.book.vertical) {
        splitDownward()
      } else {
        splitAcross()
      }

      showPage(pageOf[state.word])
      follow(state)
    },
    follow,
    showPage,
    turn(pages: number) {
      const before = page
      showPage(page + pages, true)
      return page !== before
    },
    firstWord() {
      const first = pageOf.indexOf(page)
      const sentence = story.sentences.find(
        ({ words: [start] }) =>
          start.index >= first && pageOf[start.index] === page,
      )
      return sentence?.words[0] ?? story.words[first]
    },
    markPlace() {
      sentences.forEach((sentence) => sentence.classList.remove("here"))
      const sentence = sentences[highlight.sentence]
      void sentence.offsetWidth
      sentence.classList.add("here")
    },
    spots(): Spots {
      const origin = demo.getBoundingClientRect()
      const spots: Spots = new Map()
      layer.classList.remove("turning")

      for (
        let i = pageOf.indexOf(page);
        i < words.length && pageOf[i] === page;
        i++
      ) {
        const word = story.words[i]
        const rects = words[i].getClientRects()
        if (!canFly(word, story.book) || rects.length !== 1) {
          continue
        }

        spots.set(i, {
          element: words[i],
          text: words[i].textContent ?? "",
          italic: word.italic,
          size: fontSize,
          look: look(word),
          ...locate(rects[0], origin, story.book),
        })
      }

      return spots
    },
  }
}
