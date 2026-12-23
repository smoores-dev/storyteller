import { type InferValue } from "@optique/core"

import { upgradeEpub } from "@storyteller/align"

import type { upgradeEpubCommand } from "./parse.ts"

export async function runUpgradeEpub(
  parsed: InferValue<typeof upgradeEpubCommand>,
): Promise<void> {
  await upgradeEpub(parsed.input, parsed.output, {
    removeNcx: parsed.removeNcx,
  })
}
