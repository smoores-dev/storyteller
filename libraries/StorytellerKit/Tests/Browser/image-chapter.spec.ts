import type { FoliateView } from "./harness.d.ts"
import { expect, test } from "./support.ts"
import type { ReaderFixture } from "./support.ts"

// The fixture's part opener is a 98vh box around a 100%-height image, from a
// linked stylesheet, as in the book that exposed the bug. The window (1000px)
// is taller than the page (800px minus the margins), so `vh` measured from the
// window spills the image onto a blank second page, and a page turn lands
// there instead of in the next chapter.
const book = "/fixtures/image-chapter.epub"

async function layout(reader: ReaderFixture) {
  return reader.page.evaluate(() => {
    const view = document.querySelector("foliate-view") as FoliateView
    const { pages } = view.renderer as FoliateView["renderer"] & {
      pages: number
    }
    const image = window.reader.document().getElementById("plate-image")
    if (!image) throw new Error("Missing plate image")
    const range = image.ownerDocument.createRange()
    range.selectNode(image)
    return {
      // The paginator pads each section with a blank page at either end.
      textPages: pages - 2,
      imageVisible: window.reader.geometry(range).ratio,
    }
  })
}

async function expectOnePageThenNextChapter(reader: ReaderFixture) {
  const { textPages, imageVisible } = await layout(reader)
  expect(textPages).toBe(1)
  expect(imageVisible).toBeGreaterThan(0.99)

  await reader.page.evaluate(() => window.reader.turnPage("next"))
  expect((await reader.snapshot()).sectionIndex).toBe(2)
  expect((await reader.measure("after-heading")).ratio).toBeGreaterThan(0.99)
}

test("a full-page image sized in vh fits on one page", async ({ reader }) => {
  await reader.open({ book, href: "chapter-1.xhtml" })
  await expectOnePageThenNextChapter(reader)
})

test("a full-page image still fits after the margins grow", async ({
  reader,
}) => {
  await reader.open({ book, href: "chapter-1.xhtml" })
  // The stylesheet has already loaded, so its `vh` must follow the new page.
  await reader.page.evaluate(async () => {
    const view = document.querySelector("foliate-view") as FoliateView
    view.renderer.setAttribute("margin", "120px")
    await window.reader.reflow({})
  })
  await expectOnePageThenNextChapter(reader)
})

test("a full-page image loaded while scrolling fits once paginated", async ({
  reader,
}) => {
  await reader.open({ book, href: "chapter-0.xhtml" })
  await reader.page.evaluate(() => window.reader.scrollingMode())
  // The part opener's stylesheet loads in scrolled flow, where the page is the
  // whole container, then the reader switches back to pages.
  await reader.navigate("chapter-1.xhtml")
  await reader.page.evaluate(() => window.reader.scrollingMode(false))
  await expectOnePageThenNextChapter(reader)
})

for (const [selector, filename] of [
  ["img", "plate.svg"],
  // WebKit only reports range geometry for the enclosing SVG.
  ["svg", "drawing.svg"],
] as const) {
  test(`gallery jumps to an ID-less ${selector} by filename after blob rewriting`, async ({
    reader,
  }) => {
    await reader.open({
      book: "/fixtures/gallery.epub",
      href: "chapter-0.xhtml",
    })
    await reader.page.evaluate((value) => {
      const { documentID } = window.reader.readingSnapshot()
      window.reader.readingCommand({
        documentID,
        id: "gallery",
        kind: "image",
        sectionIndex: 1,
        value,
      })
    }, filename)
    await expect
      .poll(() =>
        reader.page.evaluate(() => window.reader.readingSnapshot().command),
      )
      .toMatchObject({ status: "completed", location: { sectionIndex: 1 } })

    const ratio = await reader.page.evaluate((tag) => {
      const doc = window.reader.document()
      const range = doc.createRange()
      range.selectNode(doc.querySelector(tag)!)
      return window.reader.geometry(range).ratio
    }, selector)
    expect(ratio).toBeGreaterThan(0.99)
  })
}
