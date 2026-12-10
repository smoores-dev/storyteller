import type { Root } from "hast"
import type { Plugin } from "unified"
import { visit } from "unist-util-visit"

export interface StudioUrlsOptions {
  resolveAsset: (url: string) => string | null
  resolveLink: (url: string) => string | null
}

interface JsxAttribute {
  type: string
  name?: string
  value?: unknown
}

interface JsxElement {
  type: "mdxJsxFlowElement" | "mdxJsxTextElement"
  name: string | null
  attributes: JsxAttribute[]
  data?: { _mdxExplicitJsx?: boolean | null }
}

function rewriteJsxAttribute(
  element: JsxElement,
  attribute: string,
  resolve: (url: string) => string | null,
): boolean {
  let rewritten = false
  for (const attr of element.attributes) {
    if (attr.type !== "mdxJsxAttribute" || attr.name !== attribute) {
      continue
    }

    if (typeof attr.value !== "string") {
      continue
    }

    const next = resolve(attr.value)
    if (next) {
      attr.value = next
      rewritten = true
    }
  }

  return rewritten
}

const ASSET_ATTRIBUTES: Record<string, string[]> = {
  img: ["src"],
  video: ["src", "poster"],
  source: ["src"],
}

export const rehypeStudioUrls: Plugin<[StudioUrlsOptions], Root> = (
  options,
) => {
  return (tree) => {
    visit(tree, (node) => {
      if (node.type === "element") {
        const properties = node.properties
        for (const attribute of ASSET_ATTRIBUTES[node.tagName] ?? []) {
          const value = properties[attribute]
          if (typeof value !== "string") {
            continue
          }

          const next = options.resolveAsset(value)
          if (next) {
            properties[attribute] = next
          }
        }

        if (node.tagName === "a" && typeof properties.href === "string") {
          const next = options.resolveLink(properties.href)
          if (next) {
            properties.href = next
          }
        }

        return
      }

      const type = (node as { type: string }).type
      if (type === "mdxJsxFlowElement" || type === "mdxJsxTextElement") {
        const element = node as unknown as JsxElement
        for (const attribute of ASSET_ATTRIBUTES[element.name ?? ""] ?? []) {
          if (
            rewriteJsxAttribute(element, attribute, options.resolveAsset) &&
            element.data
          ) {
            element.data._mdxExplicitJsx = false
          }
        }

        if (element.name === "a") {
          rewriteJsxAttribute(element, "href", options.resolveLink)
        }
      }
    })
  }
}
