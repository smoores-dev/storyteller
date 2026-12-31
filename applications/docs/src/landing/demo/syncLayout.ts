import type { Word } from "./story"

const continues = (word: Word) => word.punctuation || word.group !== word.index

export function splitIntoRows(
  words: Word[],
  {
    seconds,
    width,
    space,
    fewest,
    widthOf,
  }: {
    seconds: number
    width: number
    space: number
    fewest: number
    widthOf: (word: Word) => number
  },
) {
  const rows = [[words[0]]]

  const fits = (row: Word[], index: number) => {
    let needed = widthOf(words[index])
    row.forEach((word) => (needed += widthOf(word) + space))
    for (let i = index + 1; words[i]?.punctuation; i++) {
      needed += widthOf(words[i])
    }

    return needed <= width && words[index].end - row[0].start <= seconds
  }

  for (let i = 1; i < words.length; i++) {
    const word = words[i]
    const row = rows[rows.length - 1]
    if (word.punctuation || fits(row, i)) {
      row.push(word)
      continue
    }

    let cut = row.length
    if (continues(word)) {
      while (cut > 1 && continues(row[cut - 1])) {
        cut--
      }

      cut = Math.max(1, cut - 1)
    }

    rows.push([...row.splice(cut), word])
  }

  const last = rows[rows.length - 1]
  const before = rows.at(-2) ?? []
  while (
    last.filter((word) => !word.punctuation).length < fewest &&
    before.length > fewest
  ) {
    last.unshift(...before.splice(-1))
    while (continues(last[0]) && before.length > 1) {
      last.unshift(...before.splice(-1))
    }
  }

  return rows
}

export function spreadOut(
  items: { x: number; width: number }[],
  { gap, width }: { gap: number; width: number },
) {
  const pushRight = () => {
    for (let i = 1; i < items.length; i++) {
      const before = items[i - 1]
      items[i].x = Math.max(items[i].x, before.x + before.width + gap)
    }
  }

  if (items.length === 0) {
    return
  }

  pushRight()
  const last = items[items.length - 1]
  last.x = Math.min(last.x, width - last.width)
  for (let i = items.length - 2; i >= 0; i--) {
    items[i].x = Math.min(items[i].x, items[i + 1].x - items[i].width - gap)
  }

  if (items[0].x < 0) {
    items[0].x = 0
    pushRight()
  }
}

export function wavePath(
  levels: Uint8Array,
  {
    start,
    step,
    pixelsPerSecond,
    width,
    middle,
    height,
  }: {
    start: number
    step: number
    pixelsPerSecond: number
    width: number
    middle: number
    height: number
  },
) {
  const above: string[] = []
  const below: string[] = []

  for (let x = 0; x <= width; x += 1.5) {
    const position = (start + x / pixelsPerSecond) / step
    const index = Math.floor(position)
    const part = position - index
    const level =
      (levels[index] ?? 0) * (1 - part) + (levels[index + 1] ?? 0) * part
    const reach = Math.max(0.7, (level / 255) * height)
    above.push(`${x.toFixed(1)} ${(middle - reach).toFixed(1)}`)
    below.push(`${x.toFixed(1)} ${(middle + reach * 0.92).toFixed(1)}`)
  }

  return `M${above.join("L")}L${below.reverse().join("L")}Z`
}
