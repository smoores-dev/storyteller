import { clamp, lerp } from "./math"
import type { Mode, PartId } from "./scenes"

export type Shell = "paper" | "window" | "phone" | "ereader" | "watch" | "tv"

export interface Frame {
  shell: Shell
  x: number
  y: number
  width: number
  height: number
  radius: number
  border: number
  chin: number
  innerRadius: number
  opacity: number
}

interface BookPose {
  center: number
  bottom: number
  size: number
  turn: number
  tilt: number
  disc: number
  opacity: number
}

export interface Pose {
  frame: Frame
  ebook: BookPose
  audiobook: BookPose
}

interface Unit {
  x: number
  y: number
  width: number
}

type Picture = Pose & { lifted: number }

export interface Poses extends Record<PartId, Pose> {
  open: Pose & { switchTop: number; end: number }
  sync: Pose & { rowsTop: number }
  library: Picture
  covers: Picture
  shelf: Picture
  report: Picture
  invite: Picture
  apps: Pose & { phone: Unit; watch: Unit }
}

export type Layout = "desktop" | "low" | "tablet" | "phone"

export interface View {
  layout: Layout
  width: number
  height: number
  screen: number
  playerHeight: number
  belowIntro: number
}

export interface Arrangement {
  mode: Mode
  way: Mode
  joined: boolean
  mirrored: boolean
  setupHeight: number
  setupTop: number | null
}

const FACING_AWAY = -204
const SETUP_WIDTH = 720

const FRAME_MEASURES = [
  "x",
  "y",
  "width",
  "height",
  "radius",
  "border",
  "chin",
  "innerRadius",
  "opacity",
] as const

const BOOK_MEASURES = [
  "center",
  "bottom",
  "size",
  "turn",
  "tilt",
  "disc",
  "opacity",
] as const

const mix = <Key extends string>(
  measures: readonly Key[],
  from: Record<Key, number>,
  to: Record<Key, number>,
  amount: number,
) =>
  Object.fromEntries(
    measures.map((key) => [key, lerp(from[key], to[key], amount)]),
  ) as Record<Key, number>

export const mixFrames = (from: Frame, to: Frame, amount: number): Frame => ({
  shell: to.shell,
  ...mix(FRAME_MEASURES, from, to, amount),
})

export const mixBooks = (from: BookPose, to: BookPose, amount: number) =>
  mix(BOOK_MEASURES, from, to, amount)

export const isRoomy = (layout: Layout) =>
  layout === "desktop" || layout === "tablet"

export const hasTwoColumns = (layout: Layout) =>
  layout === "desktop" || layout === "low"

export const setupWidth = (view: View) => Math.min(view.width, SETUP_WIDTH)

const LIBRARY_CARDS = {
  large: {
    ebook: { x: 0.5125, y: 0.29558, width: 0.12808 },
    audiobook: { x: 0.53779, y: 0.2624, width: 0.12538 },
    gap: {
      x: 0.44115,
      y: 0.09615,
      width: 0.16827,
      height: 0.20709,
      radius: 0.0115,
    },
  },
  small: {
    ebook: { x: 0.69954, y: 0.72976, width: 0.33064 },
    audiobook: { x: 0.76503, y: 0.64446, width: 0.32442 },
    gap: {
      x: 0.51739,
      y: 0.21739,
      width: 0.43043,
      height: 0.53043,
      radius: 0.0261,
    },
  },
}

const PICTURES = {
  library: {
    large: { ratio: 0.7596, lowest: 0 },
    small: { ratio: 1.1026, lowest: 0.79 },
  },
  covers: {
    large: { ratio: 0.7198, lowest: 0 },
    small: { ratio: 1.08, lowest: 1.08 },
  },
  shelf: {
    large: { ratio: 0.7433, lowest: 0 },
    small: { ratio: 1.1026, lowest: 0.88 },
  },
  report: {
    large: { ratio: 0.7209, lowest: 0 },
    small: { ratio: 1.1023, lowest: 0.8 },
  },
  invite: {
    large: { ratio: 0.9132, lowest: 0 },
    small: { ratio: 0.9132, lowest: 0.913 },
  },
}

export const libraryCard = (layout: Layout) =>
  LIBRARY_CARDS[isRoomy(layout) ? "large" : "small"]

const frameOf = (
  shell: Shell,
  box: Pick<Frame, "x" | "y" | "width" | "height" | "radius"> & Partial<Frame>,
): Frame => ({
  border: 0,
  chin: 0,
  innerRadius: box.radius,
  opacity: 1,
  ...box,
  shell,
})

const bookOf = (pose: Partial<BookPose>): BookPose => ({
  center: 0,
  bottom: 0,
  size: 0,
  turn: 0,
  tilt: 0,
  disc: 0,
  opacity: 1,
  ...pose,
})

const middle = (view: View, height: number, lifted = 0) =>
  Math.max(view.playerHeight, (view.height - height) / 2 - lifted)

function openPose(view: View, mode: Mode): Poses["open"] {
  const { layout, width, height, screen, belowIntro, playerHeight: top } = view
  const booksBeside = layout !== "phone"

  const pageHeight = {
    desktop: clamp(height - top - 88, 300, 640),
    low: height - top - 78,
    tablet: clamp(Math.min(screen - 168, belowIntro - 158), 260, 600),
    phone: clamp(screen * 0.56, 262, 440),
  }[layout]
  const pageWidth = {
    desktop: Math.min(pageHeight * 0.75, width - 170, 480),
    low: width - 84,
    tablet: clamp(pageHeight * 0.75, 360, Math.min(width - 170, 480)),
    phone: width,
  }[layout]
  const x = width - pageWidth
  const y = {
    desktop: top + Math.max(0, (height - top - pageHeight - 80) / 2),
    low: top + 6,
    tablet: 12,
    phone: 86,
  }[layout]

  const size = isRoomy(layout) ? clamp(x * 0.66, 96, 158) : 54
  const bottom = {
    desktop: y + pageHeight + 18,
    low: y + pageHeight + 8,
    tablet: y + pageHeight + 18,
    phone: y + 2,
  }[layout]
  const front = booksBeside ? x - size * 0.3 : width - size / 2 - 14
  const back = front - size * (booksBeside ? 0.62 : 1.12)
  const between = (front + back) / 2

  const pose = {
    frame: frameOf("paper", {
      x,
      y,
      width: pageWidth,
      height: pageHeight,
      radius: 16,
    }),
    ebook: bookOf({ center: back, bottom, size, turn: -24 }),
    audiobook: bookOf({
      center: front,
      bottom: bottom + (isRoomy(layout) ? 10 : 0),
      size,
      turn: -24,
    }),
    switchTop: y + pageHeight + (isRoomy(layout) ? 22 : 12),
    end: y + pageHeight + (isRoomy(layout) ? 66 : 62),
  }

  if (mode === "read") {
    pose.ebook.center = between
    pose.audiobook.center = between
    pose.audiobook.turn = FACING_AWAY
  }

  if (mode === "listen") {
    const cover = isRoomy(layout)
      ? Math.min(pageWidth * 0.5, pageHeight * 0.84 - 131)
      : Math.min(pageHeight * 0.42, 190)
    pose.ebook.center = between
    pose.ebook.turn = FACING_AWAY
    Object.assign(pose.audiobook, {
      center: x + pageWidth / 2 - cover * 0.21,
      bottom: y + (isRoomy(layout) ? pageHeight * 0.16 : 26) + cover,
      size: cover,
      turn: -16,
      disc: 1,
    })
  }

  return pose
}

function syncPose(
  view: View,
  page: Frame,
  { joined, mirrored }: Arrangement,
): Poses["sync"] {
  const { layout, width, height, playerHeight } = view
  const size = {
    desktop: clamp(height * 0.115, 70, 100),
    low: 48,
    tablet: clamp(height * 0.14, 78, 112),
    phone: clamp(height * 0.13, 28, 42),
  }[layout]
  const top = {
    desktop: playerHeight,
    low: playerHeight + 4,
    tablet: 14,
    phone: 9,
  }[layout]
  const bottom = top + size * 1.5
  const side = mirrored ? -1 : 1
  const apart = (joined ? size * 0.55 : width * 0.3) * side
  const book = { bottom, size, turn: (joined ? -14 : -26) * side }

  return {
    frame: {
      ...page,
      height: Math.min(page.height, height - page.y - 8),
      opacity: 0,
    },
    ebook: bookOf({
      ...book,
      center: width / 2 - apart,
      tilt: joined ? 0 : -3 * side,
    }),
    audiobook: bookOf({
      ...book,
      center: width / 2 + apart,
      tilt: joined ? 0 : 4 * side,
    }),
    rowsTop: bottom + { desktop: 32, low: 26, tablet: 40, phone: 13 }[layout],
  }
}

function phonePose(view: View, way: Mode): Pose {
  const roomy = isRoomy(view.layout)
  const hangs = !roomy && view.playerHeight === 0
  const room = view.height - view.playerHeight
  const hanging = clamp(room * 0.82, 184, 232) * 2.06
  const height = {
    desktop: Math.min(room - 26, 660),
    low: hangs ? hanging : room - 26,
    tablet: Math.min(room - 60, 660),
    phone: hanging,
  }[view.layout]
  const width = height * (roomy || hangs ? 0.485 : 0.5)
  const x = (view.width - width) / 2 + (roomy ? 66 : 34)
  const y = hangs ? view.height - 12 - height : middle(view, height)
  const size = roomy ? width * 0.42 : 62
  const front = x - size * (roomy ? 0.43 : 0.38)
  const book = { bottom: y + height - (roomy ? 10 : 6), size, turn: -24 }

  const pose = {
    frame: frameOf("phone", {
      x,
      y,
      width,
      height,
      radius: width * 0.145,
      border: roomy ? 9 : 6,
      innerRadius: width * 0.12,
    }),
    ebook: bookOf({ ...book, center: front - size * 0.6 }),
    audiobook: bookOf({ ...book, center: front }),
  }

  if (way === "read") {
    pose.ebook.center = front - size * 0.16
    pose.audiobook.center = pose.ebook.center
    pose.audiobook.turn = FACING_AWAY
  }

  if (way === "listen") {
    pose.audiobook.center = x - size * 0.9
    pose.audiobook.disc = 1
    pose.ebook.center = pose.audiobook.center
    pose.ebook.turn = FACING_AWAY
  }

  return pose
}

function ereaderPose(view: View): Pose {
  const roomy = isRoomy(view.layout)
  const hangs = view.layout === "phone"
  const room = view.height - view.playerHeight
  const height = {
    desktop: Math.min(room - 40, 620, (view.width - 60) / 0.76),
    low: room - 26,
    tablet: Math.min(room - 60, 620, (view.width - 60) / 0.76),
    phone: Math.min(room * 1.14, view.width - 74) * 1.3,
  }[view.layout]
  const width = height * (roomy || hangs ? 0.77 : 0.79)
  const x = Math.min(
    (view.width - width) / 2 + (roomy ? 58 : 32),
    view.width - width - 2,
  )
  const y = hangs ? view.height - 12 - height : middle(view, height)
  const size = roomy ? 142 : 70
  const book = {
    center: x - size * 0.34,
    bottom: y + height - (roomy ? 8 : 4),
    size,
  }

  return {
    frame: frameOf("ereader", {
      x,
      y,
      width,
      height,
      radius: roomy ? 24 : 16,
      border: roomy ? 20 : 11,
      chin: roomy ? 26 : 12,
      innerRadius: 5,
    }),
    ebook: bookOf({ ...book, turn: -24 }),
    audiobook: bookOf({ ...book, turn: FACING_AWAY }),
  }
}

function watchPose(view: View): Pose {
  const roomy = isRoomy(view.layout)
  const width = roomy ? 236 : clamp(view.height * 0.7, 152, 200)
  const height = width * 1.2
  const x = Math.min(
    (view.width - width) / 2 + (roomy ? 104 : 64),
    view.width - width - 10,
  )
  const y = middle(view, height)
  const size = roomy ? 176 : Math.min(96, view.width * 0.26)
  const book = {
    center: x - size * (roomy ? 1.06 : 1.02),
    bottom: y + height - (roomy ? 22 : 12),
    size,
  }

  return {
    frame: frameOf("watch", {
      x,
      y,
      width,
      height,
      radius: width * 0.3,
      border: width * 0.055,
      innerRadius: width * 0.25,
    }),
    ebook: bookOf({ ...book, turn: FACING_AWAY + 360 }),
    audiobook: bookOf({ ...book, turn: -20, disc: 1 }),
  }
}

function booksInFront(
  frame: Frame,
  { size, inset, bottom }: { size: number; inset: number; bottom: number },
  opacity = 1,
) {
  const book = { bottom, size, turn: -24, opacity }
  const center = frame.x + size * 0.5 + inset
  return {
    ebook: bookOf({ ...book, center }),
    audiobook: bookOf({ ...book, center: center + size * 0.6 }),
  }
}

function tvPose(view: View): Pose {
  const roomy = isRoomy(view.layout)
  const room = view.height - view.playerHeight - (roomy ? 90 : 40)
  const width = Math.min(view.width, room / 0.5625, 780)
  const height = width * 0.5625
  const y = middle(view, height, roomy ? 16 : 6)
  const frame = frameOf("tv", {
    x: (view.width - width) / 2,
    y,
    width,
    height,
    radius: roomy ? 10 : 7,
    border: roomy ? 7 : 4,
    innerRadius: roomy ? 4 : 3,
  })

  return {
    frame,
    ...booksInFront(frame, {
      size: roomy ? clamp(width * 0.11, 54, 84) : 40,
      inset: 3,
      bottom: y + height + (roomy ? 15 : 9),
    }),
  }
}

function browserPose(view: View): Pose {
  const roomy = isRoomy(view.layout)
  const width = Math.min(view.width, view.layout === "tablet" ? 660 : 780)
  const height = {
    desktop: Math.min(width * 0.72, view.height - view.playerHeight - 60),
    low: view.height - view.playerHeight - 22,
    tablet: Math.min(width * 0.72, view.height - 46),
    phone: view.height - 22,
  }[view.layout]
  const y = middle(view, height, roomy ? 18 : 0)
  const frame = frameOf("window", {
    x: (view.width - width) / 2,
    y,
    width,
    height,
    radius: roomy ? 14 : 11,
  })

  return {
    frame,
    ...booksInFront(
      frame,
      {
        size: roomy ? clamp(width * 0.12, 62, 86) : 40,
        inset: -14,
        bottom: y + height + (roomy ? 34 : 4),
      },
      roomy ? 1 : 0,
    ),
  }
}

function pictureOf(
  view: View,
  width: number,
  { ratio, lowest }: { ratio: number; lowest: number },
): Pick<Picture, "frame" | "lifted"> {
  const margin = { desktop: 24, low: 22, tablet: 60, phone: 22 }[view.layout]
  const room = view.height - view.playerHeight - margin
  const height = Math.min(width * ratio, room)

  return {
    frame: frameOf("window", {
      x: (view.width - width) / 2,
      y: middle(view, height),
      width,
      height,
      radius: isRoomy(view.layout) ? 14 : 11,
    }),
    lifted: clamp(width * lowest - height, 0, width * ratio - height),
  }
}

function libraryPose(view: View, width: number): Picture {
  const size = isRoomy(view.layout) ? "large" : "small"
  const picture = pictureOf(view, width, PICTURES.library[size])
  const { frame, lifted } = picture
  const card = LIBRARY_CARDS[size]
  const onCard = (spot: { x: number; y: number; width: number }) =>
    bookOf({
      center: frame.x + spot.x * frame.width,
      bottom: frame.y + spot.y * frame.width - lifted,
      size: spot.width * frame.width,
    })

  return {
    ...picture,
    ebook: onCard(card.ebook),
    audiobook: onCard(card.audiobook),
  }
}

function appsFrame(
  view: View,
): Pick<Poses["apps"], "frame" | "phone" | "watch"> {
  const roomy = isRoomy(view.layout)
  const top = view.playerHeight
  const below = { desktop: 104, low: 26, tablet: 104, phone: 26 }[view.layout]
  const width = Math.min(
    view.width * (view.layout === "phone" ? 0.88 : 1),
    (view.height - Math.max(top, 8) - below) / 0.5878,
  )
  const height = width * 0.5878
  const x = view.layout === "phone" ? 0 : (view.width - width) / 2
  const y =
    view.layout === "desktop"
      ? Math.max(top, (view.height - height) / 2 - 46)
      : top + 10
  const bottom = roomy
    ? y + height + Math.min(96, width * 0.136)
    : view.height - 18
  const phone = roomy
    ? width * 0.205
    : Math.min(width * 0.27, view.height * 0.3)
  const watch = phone * 0.66
  const right = view.layout === "phone" ? view.width : x + width
  const phoneLeft = right - phone - (roomy ? 14 : 6)

  return {
    frame: frameOf("window", {
      x,
      y,
      width,
      height,
      radius: roomy ? 12 : 9,
    }),
    phone: { x: phoneLeft, y: bottom - phone * 2.13, width: phone },
    watch: {
      x: phoneLeft - watch - (roomy ? 26 : 14),
      y: bottom - watch * 1.2,
      width: watch,
    },
  }
}

function setupFrame(
  view: View,
  { setupHeight, setupTop }: Pick<Arrangement, "setupHeight" | "setupTop">,
) {
  const roomy = isRoomy(view.layout)
  const top = view.playerHeight
  const width = setupWidth(view)
  const height = Math.min(setupHeight, view.height - top - (roomy ? 60 : 22))
  return frameOf("window", {
    x: (view.width - width) / 2,
    y: clamp(
      setupTop ?? (view.height - height) / 2,
      top,
      view.height - height - (roomy ? 30 : 11),
    ),
    width,
    height,
    radius: roomy ? 14 : 11,
  })
}

export function posesFor(view: View, arrangement: Arrangement): Poses {
  const size = isRoomy(view.layout) ? "large" : "small"
  const pictureWidth =
    view.layout === "tablet" ? Math.min(view.width, 660) : view.width
  const picture = (name: keyof typeof PICTURES, scale = 1) => ({
    ...withoutBooks,
    ...pictureOf(view, pictureWidth * scale, PICTURES[name][size]),
  })

  const open = openPose(view, arrangement.mode)
  const library = libraryPose(view, pictureWidth)
  const gone = ({ center, bottom, size }: BookPose) =>
    bookOf({ center, bottom, size: size * 0.9, opacity: 0 })
  const withoutBooks = {
    ebook: gone(library.ebook),
    audiobook: gone(library.audiobook),
  }

  return {
    open,
    sync: syncPose(view, open.frame, arrangement),
    phone: phonePose(view, arrangement.way),
    ereader: ereaderPose(view),
    watch: watchPose(view),
    tv: tvPose(view),
    browser: browserPose(view),
    library,
    covers: picture("covers"),
    shelf: picture("shelf"),
    report: picture("report"),
    invite: picture("invite", isRoomy(view.layout) ? 0.82 : 1),
    apps: { ...withoutBooks, ...appsFrame(view) },
    setup: { ...withoutBooks, frame: setupFrame(view, arrangement) },
  }
}
