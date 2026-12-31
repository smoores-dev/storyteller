import { type Book, type BookKind, bookFile, directionOf } from "./books"
import { find } from "./dom"
import { clamp } from "./math"
import { createSpring } from "./spring"

const WIDTH = 150
const HEIGHT = { ebook: WIDTH * 1.497, audiobook: WIDTH }
const SPIN_TIME = 560
const LONGEST_FRAME = 34

const swing = (amount: number) =>
  amount < 0.5 ? 2 * amount ** 2 : 1 - (2 - 2 * amount) ** 2 / 2

export function createBook3D(
  element: HTMLElement,
  kind: BookKind,
  signal: AbortSignal,
) {
  const body = find(element, ".turn")
  const front = find<HTMLImageElement>(element, ".front")
  const label = find(element, ".spine span")

  let spin = 0
  let frame = 0
  let nextBook: Book | null = null

  const dress = (book: Book) => {
    nextBook = null
    if (element.dataset.book === book.id) {
      return
    }

    element.dataset.book = book.id
    element.classList.toggle("right-bound", book.rightToLeft)
    front.src = bookFile(book, `${kind}.webp`)
    label.textContent = book.spine[kind]
    label.lang = book.lang
    label.dir = directionOf(book)
  }

  const spring = createSpring(
    { center: 0, bottom: 0, size: WIDTH, turn: 0, tilt: 0, disc: 0 },
    ({ center, bottom, size, turn, tilt, disc }) => {
      const x = (center - WIDTH / 2).toFixed(2)
      const y = (bottom - HEIGHT[kind]).toFixed(2)
      const angle = turn + spin
      const facing = Math.cos((angle * Math.PI) / 180) > 0

      element.style.transform = `translate3d(${x}px,${y}px,0) scale(${(size / WIDTH).toFixed(4)})`
      element.style.visibility = facing ? "visible" : "hidden"
      body.style.transform = `perspective(1200px) rotate(${tilt.toFixed(2)}deg) rotateY(${angle.toFixed(2)}deg)`
      body.style.setProperty("--out", disc.toFixed(4))

      if (!facing && nextBook) {
        dress(nextBook)
      }
    },
    signal,
  )

  signal.addEventListener("abort", () => cancelAnimationFrame(frame))

  return {
    element,
    dress,
    moveTo: spring.moveTo,
    jumpTo: spring.jumpTo,
    spinTo(book: Book) {
      const from = spin
      const to = from < -150 ? -720 : -360
      let amount = 0
      let last = 0
      nextBook = book

      const tick = (time: number) => {
        const elapsed = last ? clamp(time - last, 0, LONGEST_FRAME) : 0
        amount = Math.min(1, amount + elapsed / SPIN_TIME)
        last = time
        spin = amount < 1 ? from + (to - from) * swing(amount) : 0
        spring.repaint()
        frame = amount < 1 ? requestAnimationFrame(tick) : 0
      }

      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(tick)
    },
  }
}
