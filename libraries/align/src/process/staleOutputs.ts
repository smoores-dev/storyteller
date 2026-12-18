import { readdir, rm } from "node:fs/promises"
import { join } from "node:path"

import { emissionFilestem } from "./audiobookFiles.ts"

export async function pruneStaleOutputs(
  outputDir: string,
  audioFilenames: string[],
) {
  const expected = new Set(audioFilenames.map(emissionFilestem))
  const existing = await listOutputFiles(outputDir)
  await Promise.all(
    existing
      .filter((f) => !expected.has(emissionFilestem(f)))
      .map((f) => rm(join(outputDir, f), { force: true })),
  )
}

async function listOutputFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const nested = await listOutputFiles(join(dir, entry.name))
      files.push(...nested.map((f) => join(entry.name, f)))
    } else if (entry.isFile()) {
      files.push(entry.name)
    }
  }
  return files
}
