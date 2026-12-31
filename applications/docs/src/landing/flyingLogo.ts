import { find } from "./demo/dom"
import { clamp, lerp } from "./demo/math"
import { motion } from "./demo/motion"

const FIRE_IN_PICTURE = { x: 0.186, y: 0.1543, width: 0.603 }

const fontSizeOf = (element: HTMLElement) =>
  parseFloat(getComputedStyle(element).fontSize)

export function flyLogo(root: HTMLElement, signal: AbortSignal) {
  const big = find(root, "h1.logo")
  const flying = find(root, ".logo.flying")
  const intro = find(root, ".intro")
  const introWords = find(intro, ".words")
  const firstStep = find(root, ".step .words")
  const navbar = find(document, ".navbar")
  const brand = find(navbar, ".navbar__brand")

  const start = { x: 0, y: 0, scale: 1 }
  const fire = { element: find(flying, "img"), from: start, to: start }
  const name = { element: find(flying, "span"), from: start, to: start }
  let bottom = 0
  let distance = 1
  let solidFrom = 0
  let frame = 0

  const fly = () => {
    frame = 0
    const progress = clamp(scrollY / distance)
    const passed = scrollY > bottom - navbar.offsetHeight

    for (const { element, from, to } of [fire, name]) {
      const x = lerp(from.x, to.x, progress)
      const y = lerp(from.y, to.y, progress) - Math.min(0, scrollY)
      const scale = lerp(1, to.scale, progress)
      element.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${scale.toFixed(5)})`
    }

    flying.style.setProperty("--progress", progress.toFixed(3))
    root.toggleAttribute("data-docked", motion.on ? progress === 1 : passed)
    root.toggleAttribute("data-solid", scrollY > solidFrom)
  }

  const measure = () => {
    const bigFire = find(big, "img").getBoundingClientRect()
    const bigName = find(big, "span").getBoundingClientRect()
    const picture = find(brand, "img").getBoundingClientRect()
    const title = find(brand, ".navbar__title")
    const smallName = title.getBoundingClientRect()

    fire.from = { x: bigFire.left, y: bigFire.top + scrollY, scale: 1 }
    fire.to = {
      x: picture.left + FIRE_IN_PICTURE.x * picture.width,
      y: picture.top + FIRE_IN_PICTURE.y * picture.height,
      scale: (FIRE_IN_PICTURE.width * picture.width) / bigFire.width,
    }

    const scale = fontSizeOf(title) / fontSizeOf(big)
    const space = smallName.height - bigName.height * scale
    name.from = { x: bigName.left, y: bigName.top + scrollY, scale: 1 }
    name.to = { x: smallName.left, y: smallName.top + space / 2, scale }

    const logo = big.getBoundingClientRect()
    bottom = logo.bottom + scrollY
    distance = Math.max(
      60,
      introWords.getBoundingClientRect().top +
        scrollY +
        logo.height -
        navbar.offsetHeight,
    )
    solidFrom = Math.max(
      firstStep.getBoundingClientRect().top + scrollY - innerHeight,
      intro.getBoundingClientRect().bottom + scrollY - navbar.offsetHeight,
    )
    fly()
  }

  const observer = new ResizeObserver(measure)
  const stopWatching = motion.watch(measure)
  observer.observe(root)
  observer.observe(introWords)
  observer.observe(brand)
  addEventListener("resize", measure, { signal })
  addEventListener(
    "scroll",
    () => {
      if (!frame) {
        frame = requestAnimationFrame(fly)
      }
    },
    { passive: true, signal },
  )
  signal.addEventListener("abort", () => {
    observer.disconnect()
    stopWatching()
    cancelAnimationFrame(frame)
  })
  measure()
}
