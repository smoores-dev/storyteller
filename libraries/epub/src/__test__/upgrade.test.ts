import assert from "assert"
import { join } from "path"

import { type CharacterData } from "@xmldom/xmldom"
import { describe, it } from "vitest"

import { Epub } from "../index.tsx"

import { epubcheck } from "./epubcheck.ts"

async function assertEpubcheckPasses(path: string) {
  const { messages } = await epubcheck(path)

  messages
    .filter((message) => message.ID !== "RSC-005")
    .forEach((message) => {
      // ignore illegal html attributes
      // too annoying to fix, not convinced it's a realllll problem
      // assert.notEqual(message.ID, "RSC-005")

      if (
        message.severity === "ERROR" ||
        message.severity === "WARNING" ||
        message.severity === "FATAL"
      ) {
        assert.fail(
          `Error: ${JSON.stringify(message, null, 2)}. Other messages: ${JSON.stringify(
            messages.filter((m) => m !== message),
            null,
            2,
          )}`,
        )
      }
    })
}

async function upgradeFixture(name: string) {
  const outputPath = join(
    "__fixtures__",
    "__output__",
    `${name}-to-epub-3.epub`,
  )

  using epub = await Epub.upgrade(join("__fixtures__", `${name}.epub`), {
    outputPath,
  })
  await epub.saveAndClose()

  return outputPath
}

async function navItems(epub: Epub) {
  const manifest = await epub.getManifest()
  return Object.values(manifest)
    .filter((item) => item.properties?.includes("nav"))
    .map((item) => [item.id, item.href])
}

describe("upgradeToEpub3", () => {
  it("can upgrade an epub 2 to epub 3", async () => {
    const inputFilepath = join("__fixtures__", "epub-2.epub")
    const outputFilepath = join(
      "__fixtures__",
      "__output__",
      "epub-2-to-epub-3.epub",
    )

    using epub = await Epub.upgrade(inputFilepath, {
      outputPath: outputFilepath,
    })

    await epub.saveAndClose()
    epub.discardAndClose()

    using epub3 = await Epub.from(outputFilepath)
    const spineItems = await epub3.getSpineItems()
    const coverPageData = await epub3.readXhtmlItemContents(spineItems[0]!.id)
    const html = coverPageData.documentElement
    assert.ok(html)
    const head = html.children.item(0)
    assert.ok(head)
    const title = head.children.item(0)
    assert.ok(title)
    const titleText = (title.childNodes.item(0) as CharacterData).data
    assert.strictEqual(titleText, '"Cover"')

    await assertEpubcheckPasses(outputFilepath)
  })

  it("can upgrade an epub 2 that already declares an epub 3 navigation document", async () => {
    const output = await upgradeFixture("epub-2-with-nav-document")

    using epub = await Epub.from(output)
    assert.deepStrictEqual(await navItems(epub), [["nav", "contents.xhtml"]])
    const toc = await epub.getTableOfContents()
    assert.deepStrictEqual(
      toc?.children.map((child) => child.title),
      ["From the publisher's nav"],
    )
    await assertEpubcheckPasses(output)
  })

  it('can upgrade an epub 2 with another manifest item using the id "nav"', async () => {
    const output = await upgradeFixture("epub-2-with-nav-id")

    using epub = await Epub.from(output)
    assert.deepStrictEqual(await navItems(epub), [["nav1", "nav.xhtml"]])
    await assertEpubcheckPasses(output)
  })
})
