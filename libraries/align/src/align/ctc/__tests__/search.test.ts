import { describe, expect, it } from "vitest"

import {
  type BoundaryFitOptions,
  type PositionedDocument,
  findBoundariesInDocument,
} from "../search.ts"

const FRAMES_PER_CHAR = 4

function randomText(length: number, seed: number) {
  let state = seed
  let text = ""
  for (let i = 0; i < length; i++) {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff
    text += String.fromCharCode(97 + (state % 26))
  }
  return text
}

/**
 * Build a document from segments laid end to end, where each document
 * character sits FRAMES_PER_CHAR frames after the one before it. Returns the
 * frame range of every segment so tests can mask or locate them.
 */
function buildDocument(segments: string[]) {
  const text = segments.join("")
  const document: PositionedDocument = {
    text,
    positions: Array.from(text, (_, i) => i * FRAMES_PER_CHAR),
  }
  const frameRanges: [number, number][] = []
  let start = 0
  for (const segment of segments) {
    frameRanges.push([
      start * FRAMES_PER_CHAR,
      (start + segment.length) * FRAMES_PER_CHAR,
    ])
    start += segment.length
  }
  return { document, frameRanges }
}

/**
 * A segment of filler as long as `query`, with a short excerpt of the query
 * planted at every `offsets` entry, at the same offset it has in the query.
 * The excerpts all sit on one line through the segment: a fit that
 * matches only a sliver of its query.
 */
function sparseCopy(
  query: string,
  offsets: number[],
  excerptLength: number,
  seed: number,
) {
  let segment = randomText(query.length, seed)
  for (const offset of offsets) {
    segment =
      segment.slice(0, offset) +
      query.slice(offset, offset + excerptLength) +
      segment.slice(offset + excerptLength)
  }
  return segment
}

function options(excludedRanges: [number, number][] = []): BoundaryFitOptions {
  return {
    minSlope: 2,
    maxSlope: 15,
    inlierTolerance: 2500,
    excludedRanges,
  }
}

const QUERY_LENGTH = 5000

const EXCERPT_LENGTH = 20
const EXCERPT_OFFSETS = [100, 1000, 1900, 2800, 3700, 4600]

describe("findBoundariesInDocument", () => {
  it("finds a query narrated once in the document", () => {
    const query = randomText(QUERY_LENGTH, 1)
    const {
      document,
      frameRanges: [, narrated],
    } = buildDocument([randomText(5000, 2), query, randomText(5000, 3)])

    const result = findBoundariesInDocument(query, document, options())

    expect(result).not.toBeNull()
    expect(result?.confidence).toBeGreaterThan(0.95)
    expect(result?.start).toBeLessThanOrEqual(narrated![0])
    expect(result?.end).toBeGreaterThanOrEqual(narrated![1])
    expect(result?.evidenceRange).toEqual([0, QUERY_LENGTH])
  })

  it("finds the unclaimed copy of a query if it is narrated twice", () => {
    // A gram that matches both copies counts once against confidence
    const query = randomText(QUERY_LENGTH, 4)
    const {
      document,
      frameRanges: [, claimed, , unclaimed],
    } = buildDocument([
      randomText(2000, 5),
      query,
      randomText(5000, 6),
      query,
      randomText(2000, 7),
    ])

    const result = findBoundariesInDocument(
      query,
      document,
      options([claimed!]),
    )

    expect(result).not.toBeNull()
    expect(result?.confidence).toBeGreaterThan(0.95)
    expect(result?.start).toBeGreaterThanOrEqual(claimed![1])
    expect(result?.start).toBeLessThanOrEqual(unclaimed![0])
    expect(result?.end).toBeGreaterThanOrEqual(unclaimed![1])
  })

  it("rejects a query whose audio was already claimed, even if a few stray grams line up elsewhere", () => {
    // Masked out, the claimed copy leaves only the stray excerpts, which all
    // sit on one line. Judged against the unclaimed audio alone they would be
    // a perfectly consistent fit; judged against the whole document they are
    // 66 of the query's ~5000 matched grams
    const query = randomText(QUERY_LENGTH, 8)
    const {
      document,
      frameRanges: [, claimed],
    } = buildDocument([
      randomText(2000, 9),
      query,
      randomText(3000, 10),
      sparseCopy(query, EXCERPT_OFFSETS, EXCERPT_LENGTH, 11),
      randomText(2000, 12),
    ])

    const result = findBoundariesInDocument(
      query,
      document,
      options([claimed!]),
    )

    expect(result).toBeNull()
  })

  it("accepts a sparse fit when every match is on the line", () => {
    const query = randomText(QUERY_LENGTH, 13)
    const {
      document,
      frameRanges: [, narrated],
    } = buildDocument([
      randomText(3000, 14),
      sparseCopy(query, EXCERPT_OFFSETS, EXCERPT_LENGTH, 15),
      randomText(3000, 16),
    ])

    const result = findBoundariesInDocument(query, document, options())

    expect(result).not.toBeNull()
    expect(result?.confidence).toBeGreaterThan(0.95)
    expect(result?.start).toBeLessThanOrEqual(
      narrated![0] + EXCERPT_OFFSETS[0]! * FRAMES_PER_CHAR,
    )
    expect(result?.end).toBeGreaterThanOrEqual(
      narrated![0] + EXCERPT_OFFSETS.at(-1)! * FRAMES_PER_CHAR,
    )
  })

  it("rejects a sparse fit when many matches are off the line", () => {
    const query = randomText(QUERY_LENGTH, 13)
    const strays = [400, 2200, 3100, 4000].map((offset) =>
      query.slice(offset, offset + EXCERPT_LENGTH),
    )
    const { document } = buildDocument([
      randomText(3000, 14),
      sparseCopy(query, EXCERPT_OFFSETS, EXCERPT_LENGTH, 15),
      randomText(3000, 16),
      // Strays far past the sparse copy and in reverse query order, so no
      // pair of them, or of a stray and an inlier, has a plausible slope
      ...strays
        .toReversed()
        .flatMap((stray, i) => [randomText(20_000, 17 + i), stray]),
    ])

    const result = findBoundariesInDocument(query, document, options())

    expect(result).toBeNull()
  })
})
