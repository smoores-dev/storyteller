import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname } from "node:path"

import tailwindcss from "@tailwindcss/postcss"
import postcss, { type AtRule, type Container, type Plugin } from "postcss"
import selectorParser from "postcss-selector-parser"

const ROOT_CLASS = "st-alignment-reviewer"
const INPUT = "src/style.css"
const OUTPUT = "dist/style.css"

const scope = selectorParser().astSync(
  `:where(.${ROOT_CLASS}, .${ROOT_CLASS} *)`,
).first.first

const documentRoots = new Set([":root", ":host", "html", "body"])

const legacyPseudoElements = new Set([
  ":before",
  ":after",
  ":first-line",
  ":first-letter",
])

function isPseudoElement(node: selectorParser.Node) {
  return (
    node.type === "pseudo" &&
    (node.value.startsWith("::") || legacyPseudoElements.has(node.value))
  )
}

function isDocumentRoot(selector: selectorParser.Selector) {
  const [only, ...rest] = selector.nodes
  return (
    rest.length === 0 &&
    only !== undefined &&
    documentRoots.has(only.value ?? "")
  )
}

const scopeSelectors = selectorParser((selectors) => {
  selectors.each((selector) => {
    if (selector.toString().includes(`.${ROOT_CLASS}`)) return
    if (isDocumentRoot(selector)) {
      selector.nodes = [selectorParser.className({ value: ROOT_CLASS })]
      return
    }
    const lastCombinator = selector.nodes.findLastIndex(
      (node) => node.type === "combinator",
    )
    const pseudoElement = selector.nodes.findIndex(
      (node, index) => index > lastCombinator && isPseudoElement(node),
    )
    const target = selector.nodes[pseudoElement]
    if (target) {
      selector.insertBefore(target, scope.clone())
    } else {
      selector.append(scope.clone())
    }
  })
})

function insideKeyframes(node: Container | undefined): boolean {
  if (!node) return false
  if (node.type === "atrule" && (node as AtRule).name.endsWith("keyframes")) {
    return true
  }
  return insideKeyframes(node.parent as Container | undefined)
}

const scopeToRoot: Plugin = {
  postcssPlugin: "scope-to-root",
  Rule(rule) {
    if (insideKeyframes(rule.parent)) return
    rule.selector = scopeSelectors.processSync(rule.selector)
  },
}

const css = await readFile(INPUT, "utf8")
const result = await postcss([
  tailwindcss({ optimize: { minify: true } }),
  scopeToRoot,
]).process(css, { from: INPUT, to: OUTPUT })

await mkdir(dirname(OUTPUT), { recursive: true })
await writeFile(OUTPUT, result.css)
