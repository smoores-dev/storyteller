import assert from "node:assert"

import { describe, it } from "vitest"

import {
  type LoadedCtcModel,
  cutChunks,
  emitChunks,
  resolveCtcRun,
} from "../src/index.ts"

const SAMPLES_PER_FRAME = 320
const SAMPLE_RATE = 16000

const heard: Float32Array[] = []

function echoModel(chunkSeconds: number, contextSeconds: number) {
  return {
    run: {
      ...resolveCtcRun({ model: "quartznet15x5", language: "ja" }),
      batchSize: 2,
      chunkSeconds,
      contextSeconds,
    },
    samplesPerFrame: SAMPLES_PER_FRAME,
    minSamples: SAMPLES_PER_FRAME,
    compute: (chunks: Float32Array[]) => {
      heard.push(...chunks)
      return Promise.resolve(
        chunks.map((chunk) => {
          const frames = Math.floor(chunk.length / SAMPLES_PER_FRAME)
          const values = Float32Array.from(
            { length: frames },
            (_, f) => chunk[f * SAMPLES_PER_FRAME] ?? 0,
          )
          return { values, frames, classes: 1 }
        }),
      )
    },
  } as LoadedCtcModel
}

function ramp(seconds: number) {
  return Float32Array.from({ length: seconds * SAMPLE_RATE }, (_, i) => i)
}

describe("chunks with context", () => {
  for (const seconds of [3, 10, 47, 50]) {
    it(`emits every frame of ${seconds} s once and in order`, async () => {
      const model = echoModel(10, 2)
      const emissions = await emitChunks(
        model,
        cutChunks(ramp(seconds), model),
        null,
      )
      const values = emissions.flatMap((part) => [...part.values])
      assert.deepStrictEqual(
        values,
        Array.from({ length: seconds * 50 }, (_, f) => f * SAMPLES_PER_FRAME),
      )
    })
  }

  it("gives every chunk context, mirrored at the start of the file", async () => {
    heard.length = 0
    const model = echoModel(10, 2)
    await emitChunks(model, cutChunks(ramp(30), model), null)
    assert.deepStrictEqual(
      heard.map((chunk) => chunk.length / SAMPLE_RATE),
      [14, 14, 12],
    )
    assert.deepStrictEqual(
      heard[0]?.slice(0, 2 * SAMPLE_RATE),
      ramp(2).reverse(),
    )
    assert.strictEqual(heard[1]?.[0], 8 * SAMPLE_RATE)
  })
})
