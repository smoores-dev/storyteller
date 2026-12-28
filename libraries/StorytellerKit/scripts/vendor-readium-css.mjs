#!/usr/bin/env node
// Pulls the Readium CSS stylesheets the native clients vendor into
// `Sources/Kit/Resources/WebResources/readium-css/`.
//
// The reader renders EPUB through the vendored foliate-js. Readium CSS supplies
// the baseline those author stylesheets sit on (`ReadiumCSS-before.css`) and the
// defaults for publications that ship no stylesheet of their own
// (`ReadiumCSS-default.css`), in the right-to-left and CJK variants the reader
// selects per section.
//
// `ReadiumCSS-after.css` is deliberately *not* vendored: it is almost entirely
// the user-settings layer (`--USER__*` variables, `readium-*-on` flags) that the
// clients already implement themselves, and its pagination module competes with
// foliate's. See `UPSTREAM.md` beside the output for the detail.
//
// The files are written byte-for-byte from the pinned tag, so re-vendoring is a
// diff rather than a review. `UPSTREAM.md` is hand-maintained and is never
// touched here; it must name the tag below.
//
// Usage: scripts/vendor-readium-css.mjs [--tag <tag>] [--out <dir>]

import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const PACKAGE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const DEFAULT_OUT = join(
  PACKAGE_DIR,
  "Sources",
  "Kit",
  "Resources",
  "WebResources",
  "readium-css",
)
/** The upstream tag this copy is taken from. Bump it deliberately. */
const TAG = "v2.0.5"
const RAW_URL = "https://raw.githubusercontent.com/readium/css"

/**
 * Vendored verbatim, preserving the upstream layout below `css/dist/` so a
 * re-vendor can be diffed directory by directory. At v2.0.5 the `rtl/` and
 * `cjk-horizontal/` `before.css` files are byte-identical to the base one, and
 * the reader falls back to the base file for those two variants; both are still
 * vendored so that a future upstream change to either is not invisible.
 */
const FILES = [
  "LICENSE",
  "css/dist/ReadiumCSS-before.css",
  "css/dist/ReadiumCSS-default.css",
  "css/dist/rtl/ReadiumCSS-before.css",
  "css/dist/rtl/ReadiumCSS-default.css",
  "css/dist/cjk-horizontal/ReadiumCSS-before.css",
  "css/dist/cjk-horizontal/ReadiumCSS-default.css",
  "css/dist/cjk-vertical/ReadiumCSS-before.css",
  "css/dist/cjk-vertical/ReadiumCSS-default.css",
]

/** `css/dist/` is the part of the upstream path we do not keep. */
const DIST_PREFIX = "css/dist/"

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i++) {
    switch (argv[i]) {
      case "--tag":
        args.tag = argv[++i]
        break
      case "--out":
        args.out = resolve(argv[++i])
        break
      default:
        throw new Error(`unknown argument ${argv[i]}`)
    }
  }
  return args
}

/**
 * @param {string} tag
 * @param {string} path
 */
async function fetchRaw(tag, path) {
  const url = `${RAW_URL}/${tag}/${path}`
  const response = await fetch(url, { redirect: "follow" })
  if (!response.ok) {
    throw new Error(`${url} responded ${response.status}`)
  }
  const body = Buffer.from(await response.arrayBuffer())
  if (body.length === 0) {
    throw new Error(`${url} is empty`)
  }
  return body
}

const args = parseArgs(process.argv.slice(2))
const tag = args.tag ?? TAG
const out = args.out ?? DEFAULT_OUT

await mkdir(out, { recursive: true })

for (const path of FILES) {
  const body = await fetchRaw(tag, path)
  const name = path.startsWith(DIST_PREFIX)
    ? path.slice(DIST_PREFIX.length)
    : path
  const destination = join(out, name)
  await mkdir(dirname(destination), { recursive: true })
  await writeFile(destination, body)
  console.log(`${name}: ${body.byteLength} bytes`)
}

console.log(`\nreadium-css ${tag} written to ${out}`)
console.log("Update the tag recorded in UPSTREAM.md to match.")
