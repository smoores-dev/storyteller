import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { basename, extname, join } from "node:path"
import process from "node:process"

const header = `// This file is auto-generated, do not edit directly.
// Run \`yarn w intl gen:messages\` to update.`

const check = process.argv.includes("--check")
const dir = "messages"
const stale: string[] = []

const locales: string[] = []

for (const file of readdirSync(dir)) {
  if (!file.endsWith(".json")) continue

  const locale = basename(file, extname(file))
  locales.push(locale)

  const source = join(dir, file)
  const target = join(dir, `${locale}.d.json.ts`)
  const contents = `${header}

declare const messages: ${readFileSync(source, "utf8").trim()};

export = messages;
`

  if (check) {
    if (!existsSync(target) || readFileSync(target, "utf8") !== contents) {
      stale.push(target)
    }
    continue
  }

  writeFileSync(target, contents)
}

const localeCodeContents = `export type LocaleCode = ${locales.map((l) => `"${l}"`).join(" | ")}\n`
const localeCodePath = join("src", "locales.ts")

if (check) {
  if (
    !existsSync(localeCodePath) ||
    readFileSync(localeCodePath, "utf8") !== localeCodeContents
  ) {
    stale.push(localeCodePath)
  }
} else {
  writeFileSync(localeCodePath, localeCodeContents)
}

if (stale.length > 0) {
  console.error(
    `Stale message declarations:\n${stale.map((f) => `  ${f}`).join("\n")}`,
  )
  process.exit(1)
}
