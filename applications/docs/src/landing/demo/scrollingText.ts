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

const SENTENCES_NEARBY = 7
const READABLE = 0.5

export function createScrollingText(
  layer: HTMLElement,
  { demo, look }: { demo: HTMLElement; look: (word: Word) => Look },
) {
  const view = find(layer, ".view")
  const flow = find(layer, ".flow")

  let story: Story
  let words: HTMLElement[] = []
  let sentences: HTMLElement[] = []
  let boxes: { middle: number; height: number }[] = []
  let lines: number[] = []
  let middle = NaN
  let fontSize = 16
  let highlight: ReturnType<typeof createHighlight>

  const middleFor = ({ sentence, word }: PlayerState) => {
    const box = boxes[sentence]
    const spare = Math.max(0, box.height - view.clientHeight * READABLE) / 2
    return clamp(lines[word], box.middle - spare, box.middle + spare)
  }

  const follow = (state: PlayerState, turning = false) => {
    highlight.follow(state)
    const next = middleFor(state)
    if (next === middle) {
      return
    }

    middle = next
    layer.classList.toggle("turning", turning)
    const shift = view.clientHeight / 2 - middle
    flow.style.transform = `translate3d(0,${shift.toFixed(1)}px,0)`
  }

  return {
    view,
    fill(next: Story) {
      story = next
      const written = writeStory(flow, story, { readings: false })
      ;({ words, sentences } = written)
      highlight = createHighlight(story, written)
      boxes = sentences.map(() => ({ middle: 0, height: 0 }))
      lines = words.map(() => 0)
    },
    measure(state: PlayerState) {
      fontSize = parseFloat(getComputedStyle(flow).fontSize)
      const boxOf = ({ offsetTop, offsetHeight }: HTMLElement) => ({
        middle: offsetTop + offsetHeight / 2,
        height: offsetHeight,
      })

      boxes = sentences.map(boxOf)
      lines = words.map((word) => boxOf(word).middle)
      middle = NaN
      follow(state)
    },
    follow,
    spots(): Spots {
      const origin = demo.getBoundingClientRect()
      const box = view.getBoundingClientRect()
      const edge = box.height * 0.1
      const spots: Spots = new Map()
      layer.classList.remove("turning")

      const nearby = story.sentences.slice(
        Math.max(0, highlight.sentence - SENTENCES_NEARBY),
        highlight.sentence + SENTENCES_NEARBY + 1,
      )

      for (const word of nearby.flatMap((sentence) => sentence.words)) {
        const element = words[word.index]
        const rects = element.getClientRects()
        if (!canFly(word, story.book) || rects.length !== 1) {
          continue
        }

        const [rect] = rects
        if (rect.top < box.top + edge || rect.bottom > box.bottom - edge) {
          continue
        }

        spots.set(word.index, {
          element,
          text: element.textContent ?? "",
          italic: word.italic,
          size: fontSize,
          look: look(word),
          ...locate(rect, origin, story.book),
        })
      }

      return spots
    },
  }
}
