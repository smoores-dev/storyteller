import type { GuideClip, TocItem } from "@/reader/BookService"
import type { TextAudioMap } from "@/store/readerRegistry"

export type AudioChapter = {
  title: string | null
  start: number
  end: number
}

type AudioRange = { start: number; end: number }

type Heading = {
  title: string
  clip: Pick<GuideClip, "audioResource" | "start"> | undefined
}

const SEEK_ROUNDING = 0.05

export function getAudioChapters(
  textHrefs: string[],
  tocItems: Pick<TocItem, "href" | "title">[],
  textToAudioMap: TextAudioMap,
  headingClips: ReadonlyMap<
    string,
    Pick<GuideClip, "audioResource" | "start">
  > = new Map(),
): Map<string, AudioChapter[]> {
  const headings = new Map<string, Heading[]>()
  for (const { href, title } of tocItems) {
    if (!title) {
      continue
    }

    const textHref = href.split("#")[0] ?? href
    headings.set(textHref, [
      ...(headings.get(textHref) ?? []),
      { title, clip: headingClips.get(href) },
    ])
  }

  let current = {
    title: null as string | null,
    ranges: new Map<string, AudioRange>(),
  }
  const chapters = [current]

  const startChapter = (title: string) => {
    current = { title, ranges: new Map() }
    chapters.push(current)
  }

  const extendChapter = (audioHref: string, { start, end }: AudioRange) => {
    if (start >= end) {
      return
    }

    const range = current.ranges.get(audioHref)
    current.ranges.set(audioHref, {
      start: Math.min(range?.start ?? start, start),
      end: Math.max(range?.end ?? end, end),
    })
  }

  for (const textHref of textHrefs) {
    const audioFiles = Array.from(textToAudioMap.get(textHref)?.clips ?? [])
    const [firstFile] = audioFiles
    const inText = headings.get(textHref) ?? []
    const opening =
      inText.find(
        ({ clip }) =>
          clip &&
          firstFile &&
          clip.audioResource === firstFile[0] &&
          clip.start <= firstFile[1].start,
      ) ?? (inText[0]?.clip ? undefined : inText[0])
    if (opening) {
      startChapter(opening.title)
    }

    audioFiles.forEach(([audioHref, clip], fileIndex) => {
      const starts = inText
        .filter((heading) => heading.clip?.audioResource === audioHref)
        .map(({ title, clip }) => ({ title, start: clip?.start ?? 0 }))
        .filter(({ start }) => fileIndex > 0 || start > clip.start)
        .toSorted((a, b) => a.start - b.start)
        .filter(({ start }, index, all) => start !== all[index - 1]?.start)

      extendChapter(audioHref, {
        start: clip.start,
        end: starts[0]?.start ?? clip.end,
      })
      starts.forEach(({ title, start }, index) => {
        startChapter(title)
        extendChapter(audioHref, {
          start,
          end: starts[index + 1]?.start ?? clip.end,
        })
      })
    })
  }

  const byAudioFile = new Map<string, AudioChapter[]>()
  for (const { title, ranges } of chapters) {
    Array.from(ranges).forEach(([audioHref, range], index) => {
      const chapter = {
        ...range,
        title:
          title && ranges.size > 1
            ? `${title} [${index + 1}/${ranges.size}]`
            : title,
      }
      byAudioFile.set(audioHref, [
        ...(byAudioFile.get(audioHref) ?? []),
        chapter,
      ])
    })
  }

  for (const [audioHref, unsorted] of byAudioFile) {
    const sorted = unsorted.toSorted((a, b) => a.start - b.start)
    byAudioFile.set(
      audioHref,
      sorted.map((chapter, index) => ({
        ...chapter,
        start: index === 0 ? 0 : chapter.start,
        end: sorted[index + 1]?.start ?? chapter.end,
      })),
    )
  }

  return byAudioFile
}

export function findAudioChapter(
  chapters: AudioChapter[] | undefined,
  time: number,
): AudioChapter | null {
  return (
    chapters?.findLast((chapter) => chapter.start <= time + SEEK_ROUNDING) ??
    chapters?.[0] ??
    null
  )
}
