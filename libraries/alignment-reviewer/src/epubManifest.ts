import { type ManifestLike } from "@storyteller/alignment-reports/view"

const OPS_NAMESPACE = "http://www.idpf.org/2007/ops"

type TocEntry = NonNullable<ManifestLike["toc"]>[number]

export type FetchEpubResource = (href: string) => Promise<Blob | string>

async function fetchXml(
  fetchResource: FetchEpubResource,
  href: string,
  type: DOMParserSupportedType,
): Promise<Document> {
  const resource = await fetchResource(href)
  const text = typeof resource === "string" ? resource : await resource.text()
  return new DOMParser().parseFromString(text, type)
}

function resolveHref(base: string, href: string): string {
  const url = new URL(href, `https://epub.invalid/${base}`)
  const path = decodeURIComponent(url.pathname.slice(1))
  return url.hash ? `${path}${url.hash}` : path
}

function elementsByName(parent: Document | Element, name: string): Element[] {
  return Array.from(parent.getElementsByTagNameNS("*", name))
}

function childElements(parent: Element, name: string): Element[] {
  return Array.from(parent.childNodes).filter(
    (node): node is Element =>
      node.nodeType === node.ELEMENT_NODE &&
      (node as Element).localName === name,
  )
}

function epubTypes(element: Element): string[] {
  const type =
    element.getAttributeNS(OPS_NAMESPACE, "type") ||
    element.getAttribute("epub:type") ||
    ""
  return type.split(/\s+/).filter(Boolean)
}

function tocEntries(list: Element, navHref: string): TocEntry[] {
  return childElements(list, "li").map((item) => {
    const [label] = [
      ...childElements(item, "a"),
      ...childElements(item, "span"),
    ]
    const href = label?.getAttribute("href")
    const [children] = childElements(item, "ol")
    return {
      ...(href && { href: resolveHref(navHref, href) }),
      title: (label?.textContent ?? "").replace(/\s+/g, " ").trim(),
      ...(children && { children: tocEntries(children, navHref) }),
    }
  })
}

export async function manifestFromEpub(
  fetchResource: FetchEpubResource,
): Promise<ManifestLike> {
  const container = await fetchXml(
    fetchResource,
    "META-INF/container.xml",
    "application/xml",
  )
  const packagePath = elementsByName(container, "rootfile")[0]?.getAttribute(
    "full-path",
  )
  if (!packagePath) {
    throw new Error("META-INF/container.xml has no rootfile")
  }

  const opf = await fetchXml(fetchResource, packagePath, "application/xml")
  const items = new Map(
    elementsByName(opf, "item").map((item) => [
      item.getAttribute("id") ?? "",
      {
        href: resolveHref(packagePath, item.getAttribute("href") ?? ""),
        type: item.getAttribute("media-type") ?? undefined,
        properties: (item.getAttribute("properties") ?? "").split(/\s+/),
      },
    ]),
  )

  const readingOrder = elementsByName(opf, "itemref").flatMap((itemref) => {
    const item = items.get(itemref.getAttribute("idref") ?? "")
    return item ? [{ href: item.href, type: item.type }] : []
  })
  const resources = Array.from(items.values(), ({ href, type }) => ({
    href,
    type,
  }))

  const nav = Array.from(items.values()).find((item) =>
    item.properties.includes("nav"),
  )
  if (!nav) return { readingOrder, resources }

  const navDocument = await fetchXml(
    fetchResource,
    nav.href,
    "application/xhtml+xml",
  )
  const tocNav = elementsByName(navDocument, "nav").find((element) =>
    epubTypes(element).includes("toc"),
  )
  const [tocList] = tocNav ? childElements(tocNav, "ol") : []
  return {
    readingOrder,
    resources,
    toc: tocList ? tocEntries(tocList, nav.href) : [],
  }
}
