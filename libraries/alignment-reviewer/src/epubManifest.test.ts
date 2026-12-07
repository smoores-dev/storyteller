import { DOMParser } from "@xmldom/xmldom"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { manifestFromEpub } from "./epubManifest.ts"

const files: Record<string, string> = {
  "META-INF/container.xml": `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`,
  "OEBPS/content.opf": `<?xml version="1.0"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0">
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="cover" href="Text/cover.xhtml" media-type="application/xhtml+xml"/>
    <item id="ch1" href="Text/chapter%201.xhtml" media-type="application/xhtml+xml"/>
    <item id="ch2" href="Text/chapter2.xhtml" media-type="application/xhtml+xml"/>
    <item id="css" href="../Styles/main.css" media-type="text/css"/>
  </manifest>
  <spine>
    <itemref idref="cover" linear="no"/>
    <itemref idref="ch1"/>
    <itemref idref="ch2"/>
  </spine>
</package>`,
  "OEBPS/nav.xhtml": `<?xml version="1.0"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
  <body>
    <nav epub:type="landmarks"><ol><li><a href="Text/cover.xhtml">Cover</a></li></ol></nav>
    <nav epub:type="toc">
      <ol>
        <li>
          <a href="Text/chapter%201.xhtml">Chapter
            One</a>
          <ol>
            <li><a href="Text/chapter%201.xhtml#part-2">Part Two</a></li>
          </ol>
        </li>
        <li><span>Unlinked</span></li>
        <li><a href="Text/chapter2.xhtml">Chapter Two</a></li>
      </ol>
    </nav>
  </body>
</html>`,
}

function fetchResource(href: string) {
  const file = files[href]
  return file === undefined
    ? Promise.reject(new Error(`missing ${href}`))
    : Promise.resolve(file)
}

describe("manifestFromEpub", () => {
  beforeAll(() => {
    vi.stubGlobal("DOMParser", DOMParser)
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it("lists the spine and manifest with package-relative hrefs", async () => {
    const manifest = await manifestFromEpub(fetchResource)

    expect(manifest.readingOrder).toEqual([
      { href: "OEBPS/Text/cover.xhtml", type: "application/xhtml+xml" },
      { href: "OEBPS/Text/chapter 1.xhtml", type: "application/xhtml+xml" },
      { href: "OEBPS/Text/chapter2.xhtml", type: "application/xhtml+xml" },
    ])
    expect(manifest.resources).toContainEqual({
      href: "Styles/main.css",
      type: "text/css",
    })
  })

  it("reads the table of contents from the nav document", async () => {
    const manifest = await manifestFromEpub(fetchResource)

    expect(manifest.toc).toEqual([
      {
        href: "OEBPS/Text/chapter 1.xhtml",
        title: "Chapter One",
        children: [
          { href: "OEBPS/Text/chapter 1.xhtml#part-2", title: "Part Two" },
        ],
      },
      { title: "Unlinked" },
      { href: "OEBPS/Text/chapter2.xhtml", title: "Chapter Two" },
    ])
  })

  it("leaves out the table of contents when there is no nav document", async () => {
    const opf = files["OEBPS/content.opf"]?.replace(' properties="nav"', "")

    const manifest = await manifestFromEpub((href) =>
      href === "OEBPS/content.opf" && opf
        ? Promise.resolve(opf)
        : fetchResource(href),
    )

    expect(manifest.toc).toBeUndefined()
  })
})
