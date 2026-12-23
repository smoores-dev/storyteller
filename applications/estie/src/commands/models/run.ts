/* eslint-disable no-console */

import { type InferValue } from "@optique/core"

import {
  CTC_MODEL_FAMILIES,
  CTC_MODEL_PACKAGES,
  type CtcModelFamily,
  type CtcModelPackage,
  ctcModelLanguages,
  isCtcModelFamily,
  resolveCtcDevice,
  resolveCtcModelVariant,
} from "@storyteller/ghost-story/constants"
import {
  getModelDir,
  installModelPackage,
  isModelPackageInstalled,
} from "@storyteller/ghost-story/models"

import type { modelsCommand } from "./parse.ts"

const MMS_VARIANTS = new Set(["fp32", "fp16", "mlx"])

function packagesForFamily(
  family: CtcModelFamily,
): [string, CtcModelPackage][] {
  return Object.entries(CTC_MODEL_PACKAGES).filter(([variant]) =>
    family === "mms"
      ? MMS_VARIANTS.has(variant)
      : variant.startsWith(`${family}_`),
  )
}

export function listModels(modelDir = getModelDir()): void {
  console.log("Available CTC models:")
  for (const family of CTC_MODEL_FAMILIES) {
    const languages =
      family === "mms" ? "any language" : ctcModelLanguages(family).join(", ")
    console.log(`  ${family} (${languages})`)
    for (const [variant, model] of packagesForFamily(family)) {
      const status = isModelPackageInstalled(model, modelDir)
        ? "installed"
        : "not installed"
      console.log(`    ${variant}: ${status}`)
    }
  }
}

export async function runModels(
  parsed: InferValue<typeof modelsCommand>,
): Promise<void> {
  if (parsed.operation === "list") {
    listModels()
    return
  }

  const family = parsed.family ?? "mms"
  if (!isCtcModelFamily(family)) {
    console.error(`Unknown CTC model: ${family}`)
    console.error("\nAvailable models:")
    for (const modelFamily of CTC_MODEL_FAMILIES) {
      console.log(`  ${modelFamily}`)
    }
    process.exit(1)
  }

  const device = resolveCtcDevice(parsed.device, null)
  const variant = resolveCtcModelVariant(family, parsed.language, device)
  await installModelPackage(CTC_MODEL_PACKAGES[variant], {
    force: parsed.force,
    printOutput: true,
  })
  console.log("\nInstallation complete!")
}
