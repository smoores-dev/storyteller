import { type InferValue } from "@optique/core"

import { snapshotCtcAlignment } from "@storyteller/align"

import type { snapshotCommand } from "./parse.ts"

export async function runSnapshot(
  parsed: InferValue<typeof snapshotCommand>,
): Promise<void> {
  await snapshotCtcAlignment(parsed.epub, parsed.emissions, parsed.output)
}
