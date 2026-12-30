import {
  GuidedNavigationDocument,
  type GuidedNavigationObject,
} from "@readium/shared"

import { trackNameFromHref } from "@storyteller/alignment-reports/view"

export type Sentence = {
  fragmentId: string
  track: string
  start: number
  end: number
  text: string
}

function leavesOf(node: GuidedNavigationObject): GuidedNavigationObject[] {
  return node.children?.flatMap(leavesOf) ?? [node]
}

export function sentencesOf(guidedNavigation: unknown): Sentence[] {
  const document = GuidedNavigationDocument.deserialize(guidedNavigation)
  const sentences: Sentence[] = []
  for (const guided of document?.guided ?? []) {
    for (const child of guided.children ?? []) {
      const fragmentId = child.fragmentId
      if (!fragmentId) {
        continue
      }

      const byTrack = new Map<string, Sentence>()
      for (const { clip } of leavesOf(child)) {
        if (!clip || clip.start === undefined || clip.end === undefined) {
          continue
        }

        const track = trackNameFromHref(clip.audioResource)
        if (!track) {
          continue
        }

        const sentence = byTrack.get(track)
        byTrack.set(track, {
          fragmentId,
          track,
          start: Math.min(clip.start, sentence?.start ?? clip.start),
          end: Math.max(clip.end, sentence?.end ?? clip.end),
          text: child.plainText ?? "",
        })
      }

      sentences.push(...byTrack.values())
    }
  }

  return sentences.toSorted(
    (a, b) => a.track.localeCompare(b.track) || a.start - b.start,
  )
}

export function readingFragment(
  sentences: Sentence[],
  track: string,
  time: number,
): string | null {
  let current: Sentence | null = null
  for (const sentence of sentences) {
    if (sentence.track !== track) {
      continue
    }

    if (sentence.start > time) {
      return current !== null ? current.fragmentId : null
    }

    current = sentence
  }

  return current !== null && time < current.end ? current.fragmentId : null
}
