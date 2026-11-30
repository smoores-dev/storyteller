/**
 * Prints what the CTC model "heard": a greedy decode of an emissions
 * directory, with timestamps (seconds into each audio file) at every pause.
 *
 * Usage (from the repo root):
 *   npx tsx .claude/skills/triage-alignment/decode-emissions.ts \
 *     <emissions-dir> [file-filter] [from-seconds] [to-seconds]
 *
 * file-filter is a substring of the audio file name (e.g. "00003"). Pass ""
 * to match every file. The decode has no spaces or punctuation, and it is
 * the model's best guess per frame, so expect misspellings. A stretch of
 * narration that decodes to nothing means the model emitted only blanks
 * there.
 */
import { basename } from "node:path"

import { ctcGreedyDecode } from "../../../libraries/align/src/align/ctc/greedyDecode.ts"
import { EmissionsReader } from "../../../libraries/align/src/emit/fs.ts"

const [dir, filter = "", fromArg, toArg] = process.argv.slice(2)
if (!dir) {
  console.error(
    "usage: decode-emissions.ts <emissions-dir> [file-filter] [from-seconds] [to-seconds]",
  )
  process.exit(1)
}
const from = fromArg ? Number(fromArg) : 0
const to = toArg ? Number(toArg) : Infinity

const reader = await EmissionsReader.from(dir)
const { text, frames } = await ctcGreedyDecode(reader)
const secondsPerFrame = reader.timings[0]?.secondsPerFrame ?? 0.02

console.log(
  `files=${reader.frameMap.length} secondsPerFrame=${secondsPerFrame}`,
)

for (const [path, fileStart, fileEnd] of reader.frameMap) {
  const name = basename(path)
  if (!name.includes(filter)) continue
  const pieces: string[] = []
  let last = -10
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i] as number
    if (frame < fileStart || frame >= fileEnd) continue
    const time = (frame - fileStart) * secondsPerFrame
    if (time < from || time > to) continue
    if (time - last > 0.5) pieces.push(`\n  [${time.toFixed(2)}] `)
    pieces.push(text[i] as string)
    last = time
  }
  const seconds = ((fileEnd - fileStart) * secondsPerFrame).toFixed(1)
  console.log(`\n${name} (${seconds}s):${pieces.join("")}`)
}
