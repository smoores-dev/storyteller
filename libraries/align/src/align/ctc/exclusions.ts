import {
  EXCLUSION_SOURCES,
  type ExclusionSignal,
  type ExclusionVerdict,
  type SpineClassification,
  spineZone,
} from "@storyteller/alignment-reports"
import {
  type Document,
  type Element,
  type EpubReader,
  findXmlChildByName,
  getXhtmlBody,
  type ManifestItem,
} from "@storyteller/epub"

import { EXCLUSION_RULES, type ExclusionRule } from "./exclusionRules.ts"

export {
  type AlignmentDecisions,
  type AudioExclusion,
  CHAPTER_DECISIONS,
  type ChapterDecision,
  EXCLUSION_SOURCES,
  EXCLUSION_VERDICTS,
  type ExclusionOptions,
  type ExclusionSignal,
  type ExclusionSource,
  type ExclusionVerdict,
  NO_DECISIONS,
  NO_EXCLUSIONS,
  SPINE_ZONES,
  type SpineClassification,
  type SpineZone,
  chapterAligned,
  excludedByRule,
  isMechanical,
  spineZone,
} from "@storyteller/alignment-reports"
export { EXCLUSION_RULES, type ExclusionRule }

const VERDICT_SEVERITY: Record<ExclusionVerdict, number> = {
  exclude: 0,
  review: 1,
  include: 2,
}

const CONTENT_TYPE_SHARE = 0.5

const XHTML_TYPES = new Set(["application/xhtml+xml", "text/html"])

function textLength(element: Element): number {
  return (element.textContent ?? "").replace(/\s+/g, "").length
}

function outermostTypes(element: Element, into: Map<string, number>) {
  for (const node of Array.from(element.children)) {
    const type = node.getAttribute("epub:type")
    if (!type) {
      outermostTypes(node, into)
      continue
    }
    const length = textLength(node)
    for (const value of type.trim().split(/\s+/)) {
      if (value) into.set(value, (into.get(value) ?? 0) + length)
    }
  }
}

export function contentTypes(document: Document): string[] {
  const html = document.documentElement
  if (!html) return []

  const body = findXmlChildByName("body", html)
  if (!body) return []
  const found = new Set<string>()
  const bodyType = body.getAttribute("epub:type")
  if (bodyType) {
    for (const value of bodyType.trim().split(/\s+/)) {
      if (value) found.add(value)
    }
  }
  const typed = new Map<string, number>()
  outermostTypes(body, typed)
  const total = textLength(body)
  for (const [type, length] of typed) {
    if (total === 0 || length / total >= CONTENT_TYPE_SHARE) found.add(type)
  }
  return [...found]
}

function hasText(document: Document): boolean {
  try {
    return /\S/.test(getXhtmlBody(document).textContent ?? "")
  } catch {
    return false
  }
}

function contentTypeSignal(
  rules: ExclusionRule[],
  type: string,
): ExclusionSignal | null {
  const rule = rules.find((rule) => rule.match === type)
  if (!rule) return null
  return {
    source: "content-type",
    value: type,
    verdict: rule.verdict,
    ...(rule.division && { division: true }),
  }
}

function sourceRank(signal: ExclusionSignal): number {
  // A division type (frontmatter, bodymatter, backmatter) is the vaguest
  // content type, so it decides only when nothing but no-text disagrees
  if (signal.source === "content-type" && signal.division) {
    return EXCLUSION_SOURCES.indexOf("no-text") - 0.5
  }
  return EXCLUSION_SOURCES.indexOf(signal.source)
}

function withinSourceRank(signal: ExclusionSignal): number {
  if (signal.source === "content-type") {
    return signal.verdict === "include"
      ? 0
      : signal.verdict === "exclude"
        ? 1
        : 2
  }
  return VERDICT_SEVERITY[signal.verdict]
}

export function decide(signals: ExclusionSignal[]): ExclusionSignal | null {
  let best: ExclusionSignal | null = null
  for (const signal of signals) {
    if (!best) {
      best = signal
      continue
    }
    const bySource = sourceRank(signal) - sourceRank(best)
    if (bySource < 0) {
      best = signal
      continue
    }
    if (bySource === 0 && withinSourceRank(signal) < withinSourceRank(best)) {
      best = signal
    }
  }
  return best
}

export async function classifySpine(
  epub: EpubReader,
  { rules = EXCLUSION_RULES }: { rules?: ExclusionRule[] } = {},
): Promise<SpineClassification[]> {
  const spine: (ManifestItem & { linear: boolean })[] =
    await epub.getSpineItems()

  const classifications: SpineClassification[] = []
  for (const [index, item] of spine.entries()) {
    const zone = spineZone(index, spine.length)
    const signals: ExclusionSignal[] = []

    if (!item.linear) {
      signals.push({ source: "linear", value: "no", verdict: "exclude" })
    }
    if (item.properties?.includes("nav")) {
      signals.push({ source: "nav", value: "nav", verdict: "exclude" })
    }

    const mediaType = item.mediaType ?? "application/xhtml+xml"
    const isDocument = XHTML_TYPES.has(mediaType)
    if (!isDocument) {
      signals.push({
        source: "media-type",
        value: mediaType,
        verdict: "exclude",
      })
    }

    let xml: Document | null = null
    if (isDocument) {
      try {
        xml = await epub.readXhtmlItemContents(item.id)
      } catch {
        xml = null
      }
    }

    if (xml) {
      for (const type of contentTypes(xml)) {
        const signal = contentTypeSignal(rules, type)
        if (signal) {
          signals.push(signal)
        }
      }
    }

    if (xml && !hasText(xml)) {
      signals.push({
        source: "no-text",
        value: "",
        verdict: "exclude",
      })
    }

    const decidedBy = decide(signals)
    classifications.push({
      index,
      id: item.id,
      href: item.href,
      zone,
      verdict: decidedBy?.verdict ?? "include",
      decidedBy,
      signals,
    })
  }

  return classifications
}
