// @vitest-environment happy-dom

import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { afterEach, beforeEach, expect, test, vi } from "vitest"

const readerScript = readFileSync(
  resolve(process.cwd(), "modules/readium/ios/Resources/storyteller-reader.js"),
  "utf8",
)

type Reader = {
  setup(options?: Record<string, unknown>): void
  notifyInitialLocatorReady(expectedHref: string): void
  setFragmentIds(ids: string[]): void
  postToNative(name: string, body: unknown): void
  getFragmentPageProportion(id: string): {
    crossesPage: boolean
    proportionOnCurrentPage: number
  } | null
  findVisibleBookmarks(bookmarks: Array<Record<string, unknown>>): number[]
  findBookmarksOnPage(
    currentProgression: number,
    progressions: number[],
  ): number[]
  countedNodes(): Generator<{
    node: Node
    start: number
    length: number
  }>
  rectFromCharOffset(charOffset: number): DOMRect | null
  isOnPage(rect: DOMRect): boolean
  firstCharOffsetOnPage(): number | null
  charOffsetForElement(element: Element): number | null
  isCharOffsetOnPage(charOffset: number): boolean
  scrollToCharOffset(charOffset: number): boolean
  observer?: unknown
}

type MessageHandler = { postMessage: ReturnType<typeof vi.fn> }
type Browser = typeof window & {
  storyteller?: Reader
  readium?: Record<string, unknown>
  storytellerAPI?: {
    handleDoubleTap: ReturnType<typeof vi.fn>
    handleSelectionCleared: ReturnType<typeof vi.fn>
  }
  webkit?: { messageHandlers?: Record<string, MessageHandler> }
}

const browser = window as Browser
const observe = vi.fn()
const observerConstructor = vi.fn()

class MockIntersectionObserver {
  constructor(callback: unknown) {
    observerConstructor(callback)
  }

  observe = observe
}

function loadReader(
  options: Record<string, unknown> = { platform: "android" },
) {
  browser.eval(readerScript)
  browser.storyteller?.setup(options)
  document.dispatchEvent(new Event("DOMContentLoaded"))
}

function currentReader() {
  return browser.storyteller
}

function makeRect(left: number, right: number): DOMRect {
  return {
    left,
    right,
    width: right - left,
    top: 0,
    bottom: 10,
    height: 10,
  } as DOMRect
}

function setRects(element: Element, rects: DOMRect[]) {
  Object.defineProperty(element, "getClientRects", {
    configurable: true,
    value: () => rects,
  })
}

function setScrollMetrics({
  scrollHeight = 1000,
  scrollTop = 100,
  scrollWidth = 400,
  scrollLeft = 0,
}: {
  scrollHeight?: number
  scrollTop?: number
  scrollWidth?: number
  scrollLeft?: number
} = {}) {
  const scroller = document.scrollingElement ?? document.documentElement
  Object.defineProperty(document, "scrollingElement", {
    configurable: true,
    value: scroller,
  })
  Object.defineProperties(scroller, {
    scrollHeight: { configurable: true, value: scrollHeight },
    scrollTop: { configurable: true, value: scrollTop, writable: true },
    scrollWidth: { configurable: true, value: scrollWidth },
    scrollLeft: { configurable: true, value: scrollLeft, writable: true },
  })
}

type TestRect = DOMRect & { node: Node; offset: number }

function mockRangeRects(
  getRects: (node: Node, offset: number) => DOMRect[] = (node, offset) => [
    Object.assign(makeRect(0, 10), { node, offset }),
  ],
) {
  vi.spyOn(document, "createRange").mockImplementation(() => {
    let node: Node | null = null
    let offset = 0
    return {
      selectNode(value: Node) {
        node = value
        offset = 0
      },
      setStart(value: Node, valueOffset: number) {
        node = value
        offset = valueOffset
      },
      setEnd() {},
      getClientRects() {
        return node ? getRects(node, offset) : []
      },
    } as unknown as Range
  })
}

function countedSummary() {
  return Array.from(browser.storyteller!.countedNodes()).map(
    ({ node, start, length }) => ({
      value: node.nodeType === 3 ? node.nodeValue : node.nodeName,
      start,
      length,
    }),
  )
}

beforeEach(() => {
  document.head.innerHTML = ""
  document.body.innerHTML = '<main><p id="present">Text</p></main>'
  document.body.dir = ""
  document.documentElement.dir = ""
  document.documentElement.style.removeProperty("--USER__view")
  Object.defineProperties(browser, {
    innerWidth: { configurable: true, value: 100 },
    innerHeight: { configurable: true, value: 200 },
  })
  Object.defineProperties(browser.screen, {
    width: { configurable: true, value: 100 },
    height: { configurable: true, value: 200 },
  })
  Object.defineProperty(browser, "orientation", {
    configurable: true,
    value: 0,
  })
  Object.defineProperty(browser, "IntersectionObserver", {
    configurable: true,
    value: MockIntersectionObserver,
  })
  browser.readium = {}
  browser.storytellerAPI = {
    handleDoubleTap: vi.fn(),
    handleSelectionCleared: vi.fn(),
  }
  observe.mockClear()
  observerConstructor.mockClear()
})

afterEach(() => {
  delete browser.storyteller
  delete browser.readium
  delete browser.storytellerAPI
  delete browser.webkit
  vi.restoreAllMocks()
})

test("skips missing fragment IDs and sets up only once", () => {
  loadReader({ platform: "android", fragmentIds: ["missing", "present"] })

  expect(observe).toHaveBeenCalledTimes(1)
  expect(observe).toHaveBeenCalledWith(document.getElementById("present"))
  expect(() => browser.storyteller?.setFragmentIds(["missing"])).not.toThrow()

  const observer = browser.storyteller?.observer
  browser.storyteller?.setup({ platform: "android" })
  browser.eval(readerScript)

  expect(observerConstructor).toHaveBeenCalledTimes(1)
  expect(browser.storyteller?.observer).toBe(observer)
})

test("installs iOS at document end and defers Android setup", () => {
  const readyState = Object.getOwnPropertyDescriptor(document, "readyState")
  Object.defineProperty(document, "readyState", {
    configurable: true,
    value: "loading",
  })

  try {
    delete browser.storytellerAPI
    browser.webkit = { messageHandlers: {} }
    browser.eval(readerScript)
    expect(currentReader()?.observer).toBeDefined()

    delete browser.storyteller
    delete browser.webkit
    browser.storytellerAPI = {
      handleDoubleTap: vi.fn(),
      handleSelectionCleared: vi.fn(),
    }
    browser.eval(readerScript)
    expect(currentReader()?.observer).toBeUndefined()

    document.dispatchEvent(new Event("DOMContentLoaded"))
    expect(currentReader()?.observer).toBeDefined()
  } finally {
    if (readyState) {
      Object.defineProperty(document, "readyState", readyState)
    } else {
      Reflect.deleteProperty(document, "readyState")
    }
  }
})

test("posts Android native messages", () => {
  loadReader()

  browser.storyteller?.postToNative("storytellerDoubleClick", "sentence")
  browser.storyteller?.postToNative("storytellerSelectionCleared", null)

  expect(browser.storytellerAPI?.handleDoubleTap).toHaveBeenCalledWith(
    "sentence",
  )
  expect(browser.storytellerAPI?.handleSelectionCleared).toHaveBeenCalledWith(
    null,
  )
})

test("posts iOS native messages", () => {
  const postMessage = vi.fn()
  delete browser.storytellerAPI
  browser.webkit = {
    messageHandlers: {
      storytellerNavPrev: { postMessage },
      storytellerInitialLocatorReady: { postMessage },
    },
  }
  loadReader({ platform: "ios" })

  browser.storyteller?.postToNative("storytellerNavPrev", null)
  browser.storyteller?.postToNative("storytellerInitialLocatorReady", null)

  expect(postMessage).toHaveBeenCalledTimes(2)
  expect(postMessage).toHaveBeenNthCalledWith(1, null)
  expect(postMessage).toHaveBeenNthCalledWith(2, null)
})

test("calculates fragment page proportions", () => {
  loadReader()
  const element = document.getElementById("present")!
  setRects(element, [makeRect(-20, 30), makeRect(40, 140)])

  expect(browser.storyteller?.getFragmentPageProportion("present")).toEqual({
    crossesPage: true,
    proportionOnCurrentPage: 0.6,
  })
  expect(browser.storyteller?.getFragmentPageProportion("missing")).toBeNull()
})

test("finds visible bookmarks in scroll mode", () => {
  loadReader()
  setScrollMetrics()
  setRects(document.getElementById("present")!, [makeRect(0, 50)])

  expect(
    browser.storyteller?.findVisibleBookmarks([
      { index: 0, fragment: "present" },
      { index: 1, progression: 0.2 },
      { index: 2, progression: 0.9 },
    ]),
  ).toEqual([0, 1])
})

test("finds bookmarks on the current paged screen", () => {
  loadReader()
  setScrollMetrics({ scrollWidth: 400 })

  expect(
    browser.storyteller?.findBookmarksOnPage(0.5, [0.5, 0.65, 0.8]),
  ).toEqual([0.5, 0.65])
})

test("counts nested markup and round trips every character offset", () => {
  document.body.innerHTML =
    "<h1>Hi</h1><p>A<br/>B<span>C</span></p><!-- ignored -->"
  loadReader()
  mockRangeRects()

  const counted = Array.from(browser.storyteller!.countedNodes())
  expect(
    counted.map(({ node, start, length }) => ({
      value: node.nodeType === 3 ? node.nodeValue : node.nodeName,
      start,
      length,
    })),
  ).toEqual([
    { value: "Hi", start: 0, length: 2 },
    { value: "A", start: 2, length: 1 },
    { value: "BR", start: 3, length: 1 },
    { value: "B", start: 4, length: 1 },
    { value: "C", start: 5, length: 1 },
  ])

  for (const { node, start, length } of counted) {
    for (let offset = 0; offset < length; offset++) {
      const rect = browser.storyteller!.rectFromCharOffset(
        start + offset,
      ) as TestRect
      expect(rect.node).toBe(node)
      expect(rect.offset).toBe(offset)
    }
  }
  expect(browser.storyteller!.rectFromCharOffset(6)).toBeNull()
})

test("counts whitespace and ignores comments", () => {
  const whitespace = "  " + String.fromCharCode(10) + "  "
  document.body.innerHTML = `<!-- ignored --><p>a</p>${whitespace}<p>b</p>`
  loadReader()

  expect(countedSummary()).toEqual([
    { value: "a", start: 0, length: 1 },
    { value: whitespace, start: 1, length: 5 },
    { value: "b", start: 6, length: 1 },
  ])
})

test("uses UTF-16 code units for emoji", () => {
  document.body.innerHTML = "<p>a😀b</p>"
  loadReader()
  mockRangeRects()

  expect(countedSummary()).toEqual([{ value: "a😀b", start: 0, length: 4 }])
  for (let offset = 0; offset < 4; offset++) {
    const rect = browser.storyteller!.rectFromCharOffset(offset) as TestRect
    expect(rect.offset).toBe(offset)
  }
})

test("scrolls to a character offset in paged and scroll modes", () => {
  document.body.innerHTML = "<p>abc</p>"
  const scrollToPosition = vi.fn()
  browser.readium = { scrollToPosition }
  loadReader()
  mockRangeRects(() => [
    Object.assign(makeRect(20, 30), {
      node: document.querySelector("p")!.firstChild!,
      offset: 1,
      top: 40,
      bottom: 50,
    }),
  ])
  setScrollMetrics()

  expect(browser.storyteller!.scrollToCharOffset(1)).toBe(true)
  expect(scrollToPosition).toHaveBeenLastCalledWith(0.05, "ltr")

  document.documentElement.style.setProperty(
    "--USER__view",
    "readium-scroll-on",
  )
  expect(browser.storyteller!.scrollToCharOffset(1)).toBe(true)
  expect(scrollToPosition).toHaveBeenLastCalledWith(0.14, "ltr")
})

test("installs char navigation before initial locator readiness wrapping", () => {
  delete browser.readium
  loadReader({ platform: "ios" })

  const originalScrollToLocator = vi.fn()
  browser.readium = { scrollToLocator: originalScrollToLocator }
  browser.storyteller!.notifyInitialLocatorReady("")

  const scrollToLocator = browser.readium[
    "scrollToLocator"
  ] as typeof originalScrollToLocator & {
    storytellerInitialLocatorReadyWrapped?: boolean
  }
  expect(scrollToLocator).not.toBe(originalScrollToLocator)
  expect(scrollToLocator.storytellerInitialLocatorReadyWrapped).toBe(true)
})

test("falls back to progression when a char offset is invalid", () => {
  delete browser.storytellerAPI
  browser.webkit = { messageHandlers: {} }
  const originalScrollToLocator = vi.fn()
  const scrollToPosition = vi.fn()
  browser.readium = {
    scrollToLocator: originalScrollToLocator,
    scrollToPosition,
  }
  loadReader({ platform: "ios" })
  mockRangeRects(() => [])

  const scrollToLocator = browser.readium["scrollToLocator"] as (
    locator: unknown,
  ) => boolean
  expect(
    scrollToLocator({
      locations: { charOffset: 99, progression: 0.25 },
    }),
  ).toBe(true)
  expect(scrollToPosition).toHaveBeenCalledWith(0.25, "ltr")
  expect(originalScrollToLocator).not.toHaveBeenCalled()
})

test("emits the first character offset for a fragment that starts on the page", () => {
  document.body.innerHTML =
    '<p id="before">Before</p><p id="sentence">First<span> second</span></p>'
  loadReader({ platform: "android", fragmentIds: ["before", "sentence"] })
  setRects(document.getElementById("before")!, [makeRect(-100, -50)])
  setRects(document.getElementById("sentence")!, [
    makeRect(90, 140),
    makeRect(200, 250),
  ])

  const locator = browser.readium!["findFirstVisibleLocator"] as () => {
    locations: Record<string, unknown>
  }
  expect(locator()).toMatchObject({
    locations: {
      charOffset: 6,
      cssSelector: "#sentence",
      fragments: ["sentence"],
    },
  })
})

test("emits a fragmentless char offset when no fragment starts on the page", () => {
  document.body.innerHTML = '<p id="sentence">abc</p>'
  loadReader({ platform: "android", fragmentIds: ["sentence"] })
  setRects(document.getElementById("sentence")!, [makeRect(-100, -50)])
  mockRangeRects()

  const locator = browser.readium!["findFirstVisibleLocator"] as () => {
    locations: Record<string, unknown>
  }
  expect(locator().locations).toEqual({ charOffset: 0 })
})

test("keeps a visible fragment when it has no counted characters", () => {
  document.body.innerHTML = '<p id="sentence"><!-- comment --></p>'
  loadReader({ platform: "android", fragmentIds: ["sentence"] })
  setRects(document.getElementById("sentence")!, [makeRect(0, 50)])

  const locator = browser.readium!["findFirstVisibleLocator"] as () => {
    locations: Record<string, unknown>
  }
  expect(locator().locations).toEqual({
    cssSelector: "#sentence",
    fragments: ["sentence"],
  })
})

test("checks char offset visibility on the current page", () => {
  document.body.innerHTML = "<p>abc</p>"
  loadReader()
  mockRangeRects((node, offset) => [
    Object.assign(offset === 0 ? makeRect(-20, -10) : makeRect(0, 10), {
      node,
      offset,
    }),
  ])

  expect(browser.storyteller!.isCharOffsetOnPage(0)).toBe(false)
  expect(browser.storyteller!.isCharOffsetOnPage(1)).toBe(true)
})

test("uses the right edge for right-to-left paged offsets", () => {
  document.body.innerHTML = '<p dir="rtl">abc</p>'
  document.body.dir = "rtl"
  const scrollToPosition = vi.fn()
  browser.readium = { scrollToPosition }
  loadReader()
  mockRangeRects(() => [
    Object.assign(makeRect(20, 30), {
      node: document.querySelector("p")!.firstChild!,
      offset: 1,
    }),
  ])
  setScrollMetrics({ scrollLeft: 10 })

  expect(browser.storyteller!.scrollToCharOffset(1)).toBe(true)
  expect(scrollToPosition).toHaveBeenCalledWith(0.145, "rtl")
})
