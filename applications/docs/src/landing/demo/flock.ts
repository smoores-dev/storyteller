import { clamp, easeInOut, lerp } from "./math"
import type { Look, Spot, Spots } from "./words"

interface Bird {
  element: HTMLElement
  from: Spot
  to: Spot
  delay: number
  look: Look
}

const FONT_SIZE = 20
const SPREAD = 0.55
const ARC = 14

export function createFlock(flock: HTMLElement) {
  let birds: Bird[] = []
  let textTop = 0
  let measuredFor: string | null = null

  const kindOf = ({ centered, italic }: Spot) => {
    if (centered) {
      return "han"
    }

    return italic ? "it" : ""
  }

  const measureTextTop = () => {
    const probe = document.createElement("span")
    const text = document.createElement("b")
    probe.style.transform = "none"
    text.textContent = "Hg"
    probe.append(text)
    flock.append(probe)
    const top = text.getClientRects()[0].top - probe.getBoundingClientRect().top
    probe.remove()
    return top / FONT_SIZE
  }

  return {
    get flying() {
      return birds.length > 0
    },
    start(from: Spots, to: Spots) {
      const shared = [...from.keys()]
        .filter((word) => to.has(word))
        .sort((a, b) => a - b)

      birds = shared.map((word, i) => {
        const start = from.get(word) as Spot
        const element = document.createElement("span")
        element.textContent = start.text
        element.className = `${kindOf(start)} ${start.look}`
        return {
          element,
          from: start,
          to: to.get(word) as Spot,
          delay: shared.length > 1 ? i / (shared.length - 1) : 0,
          look: start.look,
        }
      })

      for (const bird of birds) {
        flock.append(bird.element)
        bird.from.element.classList.add("away")
        bird.to.element.classList.add("away")
      }

      if (measuredFor !== flock.lang) {
        measuredFor = flock.lang
        textTop = measureTextTop()
      }
    },
    move(progress: number, { arrived }: { arrived: boolean }) {
      for (const bird of birds) {
        const { from, to } = bird
        const amount = easeInOut(
          clamp(progress * (1 + SPREAD) - SPREAD * bird.delay),
        )
        const size = lerp(from.size, to.size, amount)
        const x = lerp(from.x, to.x, amount) - (from.centered ? size / 2 : 0)
        const y =
          lerp(from.y, to.y, amount) -
          (from.centered ? size / 2 : textTop * size) -
          Math.sin(amount * Math.PI) * ARC

        bird.element.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${(size / FONT_SIZE).toFixed(4)})`

        const { look } = arrived ? to : from
        if (look !== bird.look) {
          bird.look = look
          bird.element.className = `${kindOf(from)} ${look}`
        }
      }
    },
    land() {
      for (const { from, to } of birds) {
        from.element.classList.remove("away")
        to.element.classList.remove("away")
      }

      flock.replaceChildren()
      birds = []
    },
  }
}
