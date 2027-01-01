import assert from "node:assert"

import { describe, it } from "vitest"

import { SentenceRange, type WordRange } from "../getSentenceRanges.ts"
import { interpolateWordRanges } from "../interpolateWordRanges.ts"

function sentenceRange(
  id: number,
  audioRanges: { audiofile: string; start: number; end: number }[],
  state: SentenceRange["state"] = "matched",
) {
  return new SentenceRange(id, "ch", audioRanges, state)
}

function wordRange(
  sentenceId: number,
  id: number,
  start: number,
  end: number,
  audiofile = "a.mp3",
): WordRange {
  return {
    id,
    sentenceId,
    chapterId: "ch",
    audiofile,
    start,
    end,
    state: "matched",
  }
}

function simplify(ranges: WordRange[][]) {
  return ranges.map((group) =>
    group.map(({ id, audiofile, start, end, state }) => ({
      id,
      audiofile,
      start,
      end,
      state,
    })),
  )
}

describe("interpolateWordRanges", () => {
  it("fills missing words around matched words within the sentence", () => {
    const result = interpolateWordRanges(
      [sentenceRange(0, [{ audiofile: "a.mp3", start: 0, end: 12 }])],
      [wordRange(0, 1, 4, 8)],
      [[2, 2, 2, 2]],
    )

    assert.deepStrictEqual(simplify(result), [
      [
        { id: 0, audiofile: "a.mp3", start: 0, end: 4, state: "interpolated" },
        { id: 1, audiofile: "a.mp3", start: 4, end: 8, state: "matched" },
        { id: 2, audiofile: "a.mp3", start: 8, end: 10, state: "interpolated" },
        {
          id: 3,
          audiofile: "a.mp3",
          start: 10,
          end: 12,
          state: "interpolated",
        },
      ],
    ])
  })

  it("distributes all words when the sentence has no matched words", () => {
    const result = interpolateWordRanges(
      [
        sentenceRange(
          0,
          [{ audiofile: "a.mp3", start: 10, end: 20 }],
          "interpolated",
        ),
      ],
      [],
      [[1, 3]],
    )

    assert.deepStrictEqual(simplify(result), [
      [
        {
          id: 0,
          audiofile: "a.mp3",
          start: 10,
          end: 12.5,
          state: "interpolated",
        },
        {
          id: 1,
          audiofile: "a.mp3",
          start: 12.5,
          end: 20,
          state: "interpolated",
        },
      ],
    ])
  })

  it("treats matched words outside final clips as missing", () => {
    const result = interpolateWordRanges(
      [sentenceRange(0, [{ audiofile: "a.mp3", start: 4, end: 5 }])],
      [wordRange(0, 0, 0, 1)],
      [[1]],
    )

    assert.deepStrictEqual(simplify(result), [
      [
        {
          id: 0,
          audiofile: "a.mp3",
          start: 4,
          end: 5,
          state: "interpolated",
        },
      ],
    ])
  })

  it("expands the first empty word within its clip", () => {
    const result = interpolateWordRanges(
      [sentenceRange(0, [{ audiofile: "a.mp3", start: 0, end: 2 }])],
      [wordRange(0, 0, 0, 0)],
      [[1]],
    )

    assert.deepStrictEqual(simplify(result), [
      [
        {
          id: 0,
          audiofile: "a.mp3",
          start: 0,
          end: 0.001,
          state: "matched",
        },
      ],
    ])
  })

  it("keeps ranges within final sentence bounds", () => {
    const result = interpolateWordRanges(
      [sentenceRange(0, [{ audiofile: "a.mp3", start: 0, end: 2 }])],
      [wordRange(0, 0, 0, 1), wordRange(0, 1, 2, 2)],
      [[1, 1]],
    )

    assert.deepStrictEqual(simplify(result), [
      [
        { id: 0, audiofile: "a.mp3", start: 0, end: 1, state: "matched" },
        {
          id: 1,
          audiofile: "a.mp3",
          start: 1,
          end: 2,
          state: "interpolated",
        },
      ],
    ])
  })

  it("expands zero-length word ranges", () => {
    const result = interpolateWordRanges(
      [sentenceRange(0, [{ audiofile: "a.mp3", start: 0, end: 2 }])],
      [wordRange(0, 0, 0, 1), wordRange(0, 1, 1, 1)],
      [[1, 1]],
    )

    const ranges = result[0]!
    assert.strictEqual(ranges.length, 2)
    for (const range of ranges) assert.ok(range.end > range.start)
    assert.ok(ranges[1]!.start >= ranges[0]!.end)
  })

  it("does not expand into the next matched anchor", () => {
    const result = interpolateWordRanges(
      [sentenceRange(0, [{ audiofile: "a.mp3", start: 0, end: 2 }])],
      [wordRange(0, 0, 0, 1), wordRange(0, 2, 1, 2)],
      [[1, 1, 1]],
    )

    const ranges = result[0]!
    const missing = ranges.find((range) => range.id === 1)!
    const next = ranges.find((range) => range.id === 2)!
    assert.ok(missing.end <= next.start)
  })

  it("shares space among repeated empty anchors", () => {
    const result = interpolateWordRanges(
      [sentenceRange(0, [{ audiofile: "a.mp3", start: 0, end: 0.002 }])],
      [wordRange(0, 0, 0, 0), wordRange(0, 1, 0, 0), wordRange(0, 2, 0, 0)],
      [[1, 1, 1]],
    )

    const ranges = result[0]!
    assert.strictEqual(ranges.length, 3)
    for (const [index, range] of ranges.entries()) {
      assert.ok(range.end > range.start)
      assert.ok(range.end <= 0.002)
      if (index > 0) {
        assert.ok(range.start >= ranges[index - 1]!.end - 1e-12)
      }
    }
  })

  it("preserves a matched word in a later audio file", () => {
    const result = interpolateWordRanges(
      [
        sentenceRange(0, [
          { audiofile: "a.mp3", start: 0, end: 5 },
          { audiofile: "b.mp3", start: 0, end: 5 },
        ]),
      ],
      [wordRange(0, 2, 1, 3, "b.mp3")],
      [[1, 1, 1, 1]],
    )

    assert.deepStrictEqual(simplify(result), [
      [
        {
          id: 0,
          audiofile: "a.mp3",
          start: 0,
          end: 5,
          state: "interpolated",
        },
        {
          id: 1,
          audiofile: "b.mp3",
          start: 0,
          end: 1,
          state: "interpolated",
        },
        {
          id: 2,
          audiofile: "b.mp3",
          start: 1,
          end: 3,
          state: "matched",
        },
        {
          id: 3,
          audiofile: "b.mp3",
          start: 3,
          end: 5,
          state: "interpolated",
        },
      ],
    ])
  })

  it("does not move a boundary matched word to another file", () => {
    const result = interpolateWordRanges(
      [
        sentenceRange(0, [
          { audiofile: "a.mp3", start: 0, end: 5 },
          { audiofile: "b.mp3", start: 0, end: 5 },
        ]),
      ],
      [wordRange(0, 0, 5, 5)],
      [[1, 1]],
    )

    assert.deepStrictEqual(simplify(result), [
      [
        {
          id: 0,
          audiofile: "a.mp3",
          start: 0,
          end: 5,
          state: "interpolated",
        },
        {
          id: 1,
          audiofile: "b.mp3",
          start: 0,
          end: 5,
          state: "interpolated",
        },
      ],
    ])
  })

  it("uses the available duration of partial clips", () => {
    const result = interpolateWordRanges(
      [
        sentenceRange(0, [
          { audiofile: "a.mp3", start: 0, end: 5 },
          { audiofile: "b.mp3", start: 0, end: 5 },
        ]),
      ],
      [wordRange(0, 0, 0, 4), wordRange(0, 4, 4, 5, "b.mp3")],
      [[1, 1, 1, 1, 1]],
    )

    assert.deepStrictEqual(simplify(result), [
      [
        { id: 0, audiofile: "a.mp3", start: 0, end: 4, state: "matched" },
        {
          id: 1,
          audiofile: "a.mp3",
          start: 4,
          end: 5,
          state: "interpolated",
        },
        {
          id: 2,
          audiofile: "b.mp3",
          start: 0,
          end: 2,
          state: "interpolated",
        },
        {
          id: 3,
          audiofile: "b.mp3",
          start: 2,
          end: 4,
          state: "interpolated",
        },
        {
          id: 4,
          audiofile: "b.mp3",
          start: 4,
          end: 5,
          state: "matched",
        },
      ],
    ])
  })

  it("allocates words across multiple audio files", () => {
    const result = interpolateWordRanges(
      [
        sentenceRange(0, [
          { audiofile: "a.mp3", start: 0, end: 5 },
          { audiofile: "b.mp3", start: 0, end: 5 },
        ]),
      ],
      [],
      [[1, 1, 1, 1]],
    )

    assert.deepStrictEqual(simplify(result), [
      [
        {
          id: 0,
          audiofile: "a.mp3",
          start: 0,
          end: 2.5,
          state: "interpolated",
        },
        {
          id: 1,
          audiofile: "a.mp3",
          start: 2.5,
          end: 5,
          state: "interpolated",
        },
        {
          id: 2,
          audiofile: "b.mp3",
          start: 0,
          end: 2.5,
          state: "interpolated",
        },
        {
          id: 3,
          audiofile: "b.mp3",
          start: 2.5,
          end: 5,
          state: "interpolated",
        },
      ],
    ])
  })
})
