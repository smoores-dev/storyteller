import assert from "node:assert/strict"

import { expect, test } from "vitest"

import { getStartStage, stageStartIndex } from "@/work/stages"

test("stageStartIndex maps the pipeline stages", () => {
  assert.equal(stageStartIndex("TRANSCRIBE_CHAPTERS"), 0)
  assert.equal(stageStartIndex("SYNC_CHAPTERS"), 1)
})

test("stageStartIndex clamps legacy stages to the first stage", () => {
  assert.equal(stageStartIndex("SPLIT_TRACKS"), 0)
  assert.equal(stageStartIndex(null), 0)
  assert.equal(stageStartIndex(undefined), 0)
})

test("getStartStage follows the restart mode, then the current stage", () => {
  expect(getStartStage("full", "SYNC_CHAPTERS")).toBe("TRANSCRIBE_CHAPTERS")
  expect(getStartStage("transcription", "SYNC_CHAPTERS")).toBe(
    "TRANSCRIBE_CHAPTERS",
  )
  expect(getStartStage("sync", "TRANSCRIBE_CHAPTERS")).toBe("SYNC_CHAPTERS")
  expect(getStartStage(false, "SYNC_CHAPTERS")).toBe("SYNC_CHAPTERS")
  expect(getStartStage(false, null)).toBe("TRANSCRIBE_CHAPTERS")
})
