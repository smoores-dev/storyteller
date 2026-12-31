import { createBook3D } from "./book3d"
import { type Book, directionOf } from "./books"
import { find, findAll, setOpacity } from "./dom"
import { createExtras } from "./extras"
import { createFlock } from "./flock"
import { clamp, easeInOut, within } from "./math"
import { motion } from "./motion"
import {
  type Arrangement,
  type Frame,
  type Layout,
  type Pose,
  type Poses,
  type Shell,
  type View,
  hasTwoColumns,
  isRoomy,
  libraryCard,
  mixBooks,
  mixFrames,
  posesFor,
  setupWidth,
} from "./poses"
import type { PartId, Place, SceneId } from "./scenes"
import { createScrollTrack } from "./scrollTrack"
import type { Spots } from "./words"

export interface Part {
  id: PartId
  layer: HTMLElement
  slides?: boolean
  layout?(poses: Poses, view: View): void
  spots?(): Spots | null
  prepare?(arriving: boolean, direction: 1 | -1): void
  arrive?(): void
  leave?(): void
}

interface Scene {
  id: SceneId
  tinted?: boolean
  parts: Part[]
}

interface Turn {
  from: Part
  to: Part
  progress: number
  next: Place | null
}

const TURN_TIME = 900
const RESIZE_TIME = 260
const SETTLE_AFTER = 170
const LONGEST_FRAME = 50
const HOVER_TURN = 46

const ROOMY = "(min-width: 600px) and (min-height: 520px)"
const TWO_COLUMNS =
  "(min-width: 997px), (min-width: 640px) and (max-height: 519px)"

function currentLayout(): Layout {
  const roomy = matchMedia(ROOMY).matches
  if (matchMedia(TWO_COLUMNS).matches) {
    return roomy ? "desktop" : "low"
  }

  return roomy ? "tablet" : "phone"
}

function isScrolledTo(element: HTMLElement) {
  const margin = parseFloat(getComputedStyle(element).scrollMarginTop)
  return Math.abs(element.getBoundingClientRect().top - margin) < 40
}

function isScrolledToTheEnd() {
  return scrollY + innerHeight > document.documentElement.scrollHeight - 2
}

export function createStage(
  root: HTMLElement,
  {
    book: firstBook,
    scenes,
    signal,
    onScene,
    onPlace,
  }: {
    book: Book
    scenes: Scene[]
    signal: AbortSignal
    onScene: (scene: SceneId | null) => void
    onPlace: (place: Place) => void
  },
) {
  const stage = find(root, ".stage")
  const demo = find(stage, ".demo")
  const frame = find(stage, ".frame")
  const face = find(frame, "i")
  const screenArea = find(stage, ".screen")
  const books = find(stage, ".books")
  const flockElement = find(stage, ".flock")
  const cardGap = find(stage, ".card-gap")
  const modes = find(stage, ".modes")
  const haze = find(stage, ".haze")
  const ruler = find(stage, ".screen-ruler")
  const air = find(root, ".air")
  const header = find(document, ".navbar")
  const playerBar = find(root, ".player")
  const intro = find(root, ".intro")
  const steps = find(root, ".steps")
  const stepTexts = findAll(steps, "[data-scene] > .words")

  const parts = scenes.flatMap((scene) => scene.parts)
  const setup = find(stage, '[data-layer="setup"]')
  const places = scenes.find((scene) => scene.parts.length > 1) as Scene

  const extras = createExtras(stage)
  const flock = createFlock(flockElement)
  const track = createScrollTrack()
  const ebook = createBook3D(find(books, ".ebook"), "ebook", signal)
  const audiobook = createBook3D(find(books, ".audiobook"), "audiobook", signal)

  const arrangement: Arrangement = {
    mode: "both",
    way: "both",
    joined: false,
    mirrored: false,
    setupHeight: 0,
    setupTop: null,
  }

  let view: View
  let poses: Poses
  let place = places.parts[0]
  let position = -1
  let target = 0
  let direction: 1 | -1 = 1
  let lastScroll = 0
  let resting: Part | null = null
  let flight: { from: Part; to: Part } | null = null
  let turn: Turn | null = null
  let resize: { from: Frame; progress: number } | null = null
  let cameBy: "start" | "flight" | "jump" = "start"
  let hovered: HTMLElement | null = null
  let settling: ReturnType<typeof setTimeout> | undefined
  let animation = 0
  let lastTime = 0

  const writeAs = (book: Book) => {
    const direction = directionOf(book)
    flockElement.lang = book.lang
    flockElement.dir = direction
    arrangement.mirrored = direction === "rtl"
  }

  const partOf = (scene: Scene) => (scene === places ? place : scene.parts[0])
  const sceneOf = (part: Part) =>
    scenes.find((scene) => scene.parts.includes(part)) as Scene

  const placeBooks = (
    pose: Pick<Pose, "ebook" | "audiobook">,
    jump = false,
  ) => {
    for (const [book, seat] of [
      [ebook, pose.ebook],
      [audiobook, pose.audiobook],
    ] as const) {
      const turned = hovered === book.element && resting?.id === "open"
      const seated = {
        ...seat,
        turn: seat.turn + (turned ? HOVER_TURN : 0),
      }

      book.element.style.opacity = seat.opacity.toFixed(3)
      if (jump || !motion.on) {
        book.jumpTo(seated)
      } else {
        book.moveTo(seated)
      }
    }
  }

  const placeBooksAt = (part: Part, jump = false) => {
    placeBooks(poses[part.id], jump)
    if (part.id === "library") {
      ebook.element.style.opacity = "0"
      audiobook.element.style.opacity = "0"
    }
  }

  const drawFrame = (
    { x, y, width, height, radius, border, chin, innerRadius, opacity }: Frame,
    from: Shell,
    to: Shell,
    amount: number,
  ) => {
    const innerWidth = width - 2 * border
    const innerHeight = height - 2 * border - chin
    const left = x + border
    const top = y + border

    frame.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`
    frame.style.width = `${width.toFixed(2)}px`
    frame.style.height = `${height.toFixed(2)}px`
    frame.style.borderRadius = `${radius.toFixed(2)}px`
    frame.style.opacity = opacity.toFixed(3)
    frame.style.setProperty("--amount", amount.toFixed(3))
    frame.style.setProperty("--from", `var(--shell-${from})`)
    frame.style.setProperty("--to", `var(--shell-${to})`)

    face.style.transform = `translate(${border.toFixed(2)}px,${border.toFixed(2)}px)`
    face.style.width = `${innerWidth.toFixed(2)}px`
    face.style.height = `${innerHeight.toFixed(2)}px`
    face.style.borderRadius = `${innerRadius.toFixed(2)}px`

    flockElement.style.setProperty("--amount", amount.toFixed(3))
    for (const { style } of [face, flockElement]) {
      style.setProperty("--from", `var(--face-${from})`)
      style.setProperty("--to", `var(--face-${to})`)
    }

    const right = view.width - left - innerWidth
    const bottom = view.height - top - innerHeight
    screenArea.style.clipPath = `inset(${top.toFixed(2)}px ${right.toFixed(2)}px ${bottom.toFixed(2)}px ${left.toFixed(2)}px round ${innerRadius.toFixed(2)}px)`
  }

  const fitLayer = (
    layer: HTMLElement,
    { x, y, width, height, border, chin }: Frame,
  ) => {
    layer.style.left = `${x + border}px`
    layer.style.top = `${y + border}px`
    layer.style.width = `${width - 2 * border}px`
    layer.style.height = `${height - 2 * border - chin}px`
  }

  const moveLayer = (part: Part, now: Frame, slide: number) => {
    const own = poses[part.id].frame
    const x = now.x + now.width / 2 - own.x - own.width / 2
    const y =
      now.y + now.height / 2 - own.y - own.height / 2 + slide * now.height
    part.layer.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${(now.width / own.width).toFixed(4)})`
  }

  const tint = () => {
    const tinted = scenes.flatMap((scene, i) => (scene.tinted ? [i] : []))
    const [first] = tinted
    const last = tinted[tinted.length - 1]
    const amount = clamp(Math.min(position - first + 1, last + 1 - position))
    air.style.opacity = amount.toFixed(3)
    haze.style.setProperty("--tint", amount.toFixed(3))
  }

  const land = () => {
    flock.land()
    flight = null
  }

  const takeOff = (from: Part, to: Part) => {
    if (flight?.from === from && flight.to === to) {
      return
    }

    land()
    for (const part of parts) {
      if (part !== from && part !== to) {
        part.leave?.()
      }
    }

    const backwards = resting ? resting === to : direction < 0
    resting = null
    cameBy = "flight"
    from.prepare?.(backwards, backwards ? -1 : 1)
    to.prepare?.(!backwards, 1)
    from.layer.style.transform = ""
    to.layer.style.transform = ""
    flight = { from, to }
    onScene(null)

    const start = motion.on ? from.spots?.() : null
    const end = start ? to.spots?.() : null
    if (start && end) {
      flock.start(start, end)
    }
  }

  const rest = (part: Part) => {
    if (resting === part) {
      placeBooksAt(part)
      return
    }

    const { frame: own } = poses[part.id]
    const inLibrary = part.id === "library"
    land()
    resting = part
    drawFrame(own, own.shell, own.shell, 0)

    for (const other of parts) {
      other.layer.style.transform = ""
      other.layer.inert = other !== part
      setOpacity(other.layer, other === part ? 1 : 0)
      if (other !== part) {
        other.leave?.()
      }
    }

    extras.hideAllBut([part.id])
    extras.show(part.id, 1, own, poses)
    cardGap.style.opacity = "0"
    ebook.element.style.zIndex = inLibrary ? "2" : ""
    books.classList.toggle("live", part.id === "open" || part.id === "phone")
    placeBooksAt(part, inLibrary || cameBy === "start")

    if (cameBy !== "flight") {
      part.prepare?.(true, cameBy === "start" ? 1 : direction)
    }

    cameBy = "jump"
    part.arrive?.()
    onScene(sceneOf(part).id)
  }

  const blend = (from: Part, to: Part, progress: number) => {
    takeOff(from, to)
    const [start, end] = [poses[from.id], poses[to.id]]
    const toLibrary = to.id === "library"
    const slides = from.slides && to.slides
    const amount = easeInOut(toLibrary ? within(progress, 0, 0.88) : progress)
    const now = mixFrames(start.frame, end.frame, amount)
    const shellAmount = within(progress, 0.2, 0.52)
    drawFrame(now, start.frame.shell, end.frame.shell, shellAmount)

    const arrival = () => {
      if (flock.flying) {
        return within(progress, 0.66, 1)
      }

      return to.slides
        ? within(progress, 0.3, 0.64)
        : within(progress, 0.5, 0.86)
    }

    for (const { layer } of parts) {
      layer.inert = true
      setOpacity(layer, 0)
    }

    setOpacity(from.layer, slides ? 1 : 1 - within(progress, 0, 0.3))
    setOpacity(to.layer, slides ? 1 : arrival())
    if (!flock.flying) {
      moveLayer(from, now, slides ? amount * -0.3 : 0)
      moveLayer(to, now, slides ? 1 - amount : 0)
    }

    extras.hideAllBut([from.id, to.id])
    extras.show(from.id, 1 - within(progress, 0, 0.4), now, poses)
    extras.show(to.id, easeInOut(within(progress, 0.35, 1)), now, poses)

    books.classList.remove("live")
    placeBooks(
      {
        ebook: mixBooks(start.ebook, end.ebook, amount),
        audiobook: mixBooks(start.audiobook, end.audiobook, amount),
      },
      toLibrary,
    )
    cardGap.style.opacity = toLibrary
      ? (1 - within(progress, 0.88, 0.94)).toFixed(3)
      : "0"
    ebook.element.style.zIndex = toLibrary && amount > 0.42 ? "2" : ""
    if (toLibrary || slides) {
      const visible = slides ? 0 : 1 - within(progress, 0.94, 1)
      ebook.element.style.opacity = visible.toFixed(3)
      audiobook.element.style.opacity = visible.toFixed(3)
    }

    flock.move(progress, { arrived: shellAmount > 0.5 })
  }

  const render = () => {
    tint()
    if (turn) {
      blend(turn.from, turn.to, turn.progress)
      return
    }

    const index = clamp(Math.floor(position + 1e-4), 0, scenes.length - 2)
    const progress = clamp(position - index)
    const [from, to] = [partOf(scenes[index]), partOf(scenes[index + 1])]
    if (progress > 0.002 && progress < 0.998) {
      blend(from, to, progress)
    } else {
      rest(progress < 0.5 ? from : to)
    }
  }

  const growSetup = (elapsed: number) => {
    if (!resize) {
      return
    }

    resize.progress = Math.min(1, resize.progress + elapsed / RESIZE_TIME)
    const own = poses.setup.frame
    const now = mixFrames(resize.from, own, 1 - (1 - resize.progress) ** 3)
    fitLayer(setup, now)
    if (resting?.id === "setup") {
      drawFrame(now, own.shell, own.shell, 0)
    }

    if (resize.progress === 1) {
      resize = null
    }
  }

  const advanceTurn = (elapsed: number) => {
    if (!turn) {
      return
    }

    const { next } = turn
    const hurry = next || target !== position ? 3 : 1
    turn.progress += (elapsed / TURN_TIME) * hurry
    if (turn.progress < 1) {
      render()
      return
    }

    turn = null
    render()
    if (next) {
      showPlace(next)
    }
  }

  const advanceScroll = (elapsed: number) => {
    if (Math.abs(target - position) > 1.4) {
      position = target - Math.sign(target - position) * 0.999
    }

    const pace = track.pinned ? 150 : 80
    position += (target - position) * (1 - Math.exp(-elapsed / pace))
    if (Math.abs(target - position) < 0.0015) {
      position = target
    }

    render()
  }

  const tick = (time: number) => {
    const elapsed = clamp(time - lastTime, 0, LONGEST_FRAME)
    animation = 0
    lastTime = time
    growSetup(elapsed)
    if (turn) {
      advanceTurn(elapsed)
    } else {
      advanceScroll(elapsed)
    }

    if (turn || resize || position !== target) {
      animate()
    }
  }

  const animate = () => {
    if (animation) {
      return
    }

    if (performance.now() - lastTime > 200) {
      lastTime = performance.now() - 16
    }

    animation = requestAnimationFrame(tick)
  }

  const showPlace = (id: Place) => {
    const next = places.parts.find((part) => part.id === id) as Part
    if (turn) {
      turn.next = turn.to === next ? null : id
      return
    }

    if (next === place) {
      return
    }

    const before = place
    place = next
    onPlace(id)
    if (resting === before && motion.on) {
      turn = { from: before, to: next, progress: 0, next: null }
      animate()
    } else if (resting === before || !resting) {
      render()
    }
  }

  const settle = () => {
    if (target !== Math.round(target)) {
      target = track.settle(target, direction)
      animate()
    }
  }

  const onScroll = () => {
    if (scrollY !== lastScroll) {
      direction = scrollY > lastScroll ? 1 : -1
    }

    lastScroll = scrollY
    target = track.position()
    clearTimeout(settling)
    if (motion.on) {
      settling = setTimeout(settle, SETTLE_AFTER)
      if (position !== target) {
        animate()
      }

      return
    }

    target = Math.round(target)
    if (position !== target) {
      position = target
      render()
    }
  }

  const readView = (): View => {
    const player = playerBar.getBoundingClientRect()
    const inHeader = player.top < header.offsetHeight
    return {
      layout: currentLayout(),
      width: demo.clientWidth,
      height: demo.clientHeight,
      screen: ruler.offsetHeight,
      playerHeight: inHeader ? 0 : player.bottom - header.offsetHeight + 12,
      belowIntro: innerHeight - intro.getBoundingClientRect().bottom - scrollY,
    }
  }

  const measureSetup = () => {
    setup.style.width = `${setupWidth(view)}px`
    setup.style.height = "auto"
    arrangement.setupHeight = setup.offsetHeight
  }

  const scrollRanges = () => {
    const top = header.offsetHeight
    const below = top + view.height
    if (hasTwoColumns(view.layout)) {
      const usual = { start: innerHeight * 0.94, end: innerHeight * 0.5 }
      return { first: usual, usual }
    }

    const usual = {
      start: innerHeight * 1.02,
      end: below + (innerHeight - below) * 0.46,
    }
    const start = Math.min(usual.start, top + poses.open.end + 30)
    return { first: { start, end: Math.min(usual.end, start - 150) }, usual }
  }

  const placeSteps = () => {
    const { first, usual } = scrollRanges()
    track.place(
      stepTexts.map((text, i) => ({
        top: text.getBoundingClientRect().top + scrollY,
        ...(i === 0 ? first : usual),
      })),
    )
  }

  const spaceSteps = () => {
    const { first } = scrollRanges()
    const [text] = stepTexts
    const above =
      text.getBoundingClientRect().top -
      (text.parentElement as HTMLElement).getBoundingClientRect().top
    const wanted =
      first.start - header.offsetHeight + (isRoomy(view.layout) ? 70 : 200)
    const space = hasTwoColumns(view.layout) ? 0 : wanted - view.height - above
    const linked = document.getElementById(location.hash.slice(1))
    const cameByLink =
      position < 0 && linked && (isScrolledTo(linked) || isScrolledToTheEnd())

    steps.style.paddingTop = `${Math.round(Math.max(0, space))}px`
    if (cameByLink) {
      linked.scrollIntoView()
    }
  }

  const placeCardGap = () => {
    const { gap } = libraryCard(view.layout)
    const { frame: picture, lifted } = poses.library
    const { width } = picture
    cardGap.style.left = `${gap.x * width}px`
    cardGap.style.top = `${gap.y * width - lifted}px`
    cardGap.style.width = `${gap.width * width}px`
    cardGap.style.height = `${gap.height * width}px`
    cardGap.style.borderRadius = `${gap.radius * width}px`
  }

  const placeModes = () => {
    const { frame: page, switchTop } = poses.open
    const middle = page.x + page.width / 2
    const furthest = view.width + 8
    modes.classList.remove("bare")
    modes.classList.toggle("bare", middle + modes.offsetWidth / 2 > furthest)
    const left = clamp(
      middle - modes.offsetWidth / 2,
      -8,
      furthest - modes.offsetWidth,
    )
    modes.style.transform = `translate(${left.toFixed(1)}px,${switchTop.toFixed(1)}px)`
  }

  const layout = () => {
    land()
    view = readView()
    measureSetup()
    arrangement.setupTop = null
    poses = posesFor(view, arrangement)

    for (const part of parts) {
      const pose = poses[part.id]
      const { y, border } = pose.frame
      const hidden = Math.max(0, -y - border)
      const lifted = "lifted" in pose ? pose.lifted : 0
      if (part.id !== "sync") {
        fitLayer(part.layer, pose.frame)
      }

      part.layer.classList.toggle("hangs", hidden > 0)
      part.layer.style.setProperty("--hidden", `${hidden.toFixed(1)}px`)
      part.layer.style.setProperty("--lifted", `${(-lifted).toFixed(1)}px`)
      part.layer.style.transform = ""
      part.layout?.(poses, view)
    }

    placeCardGap()
    placeModes()
    spaceSteps()
    placeSteps()

    target = track.position()
    if (position < 0 || !motion.on) {
      position = Math.round(target)
    }

    turn = null
    resize = null
    resting = null
    cameBy = "start"
    render()
    if (position !== target) {
      onScroll()
    }
  }

  writeAs(firstBook)
  for (const book of [ebook, audiobook]) {
    book.dress(firstBook)
    book.element.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse" && resting?.id === "open") {
        hovered = book.element
        placeBooksAt(resting)
      }
    })
    book.element.addEventListener("pointerleave", () => {
      if (hovered === book.element) {
        hovered = null
        if (resting) {
          placeBooksAt(resting)
        }
      }
    })
  }

  addEventListener("scroll", onScroll, { passive: true, signal })
  signal.addEventListener("abort", () => {
    cancelAnimationFrame(animation)
    clearTimeout(settling)
  })

  return {
    layout,
    showPlace,
    get place() {
      return place.id as Place
    },
    get scene() {
      return resting ? sceneOf(resting).id : null
    },
    arrange(change: Partial<Arrangement>) {
      Object.assign(arrangement, change)
      poses = posesFor(view, arrangement)
      if (resting) {
        placeBooksAt(resting)
      } else {
        animate()
      }
    },
    placeSteps() {
      placeSteps()
      onScroll()
    },
    resizeSetup() {
      const from = poses.setup.frame
      if (resting?.id === "setup") {
        arrangement.setupTop = from.y
      }

      measureSetup()
      poses = posesFor(view, arrangement)
      fitLayer(setup, from)
      resize = { from, progress: motion.on ? 0 : 1 }
      animate()
    },
    openBook(book: Book) {
      land()
      writeAs(book)
      poses = posesFor(view, arrangement)
      parts.forEach((part) => part.layout?.(poses, view))

      const inView = resting !== null && resting.id !== "library"
      for (const { element, spinTo, dress } of [ebook, audiobook]) {
        const visible =
          element.style.visibility !== "hidden" && +element.style.opacity > 0
        if (motion.on && inView && visible) {
          spinTo(book)
        } else {
          dress(book)
        }
      }

      if (!resting) {
        animate()
        return
      }

      placeBooksAt(resting)
      resting.prepare?.(true, 1)
      resting.arrive?.()
    },
  }
}
