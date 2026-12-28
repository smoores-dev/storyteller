// @ts-nocheck
;(function () {
  if (globalThis.storyteller?.readerScriptLoaded) return

  const storyteller = globalThis.storyteller ?? {}
  globalThis.storyteller = storyteller
  storyteller.readerScriptLoaded = true
  storyteller.fragmentIds ??= []

  let setupOptions = {}
  let installed = false
  let readiumOverrideInstalled = false
  let initialLocatorReadyStarted = false

  function isAndroid() {
    return (
      setupOptions.platform === "android" ||
      typeof globalThis.Android !== "undefined" ||
      typeof globalThis.storytellerAPI !== "undefined"
    )
  }

  function isIOS() {
    return (
      setupOptions.platform === "ios" ||
      (setupOptions.platform !== "android" &&
        typeof globalThis.webkit?.messageHandlers !== "undefined")
    )
  }

  function postToNative(name, body) {
    if (isAndroid()) {
      const method =
        name === "storytellerDoubleClick"
          ? "handleDoubleTap"
          : name === "storytellerSelectionCleared"
            ? "handleSelectionCleared"
            : null
      if (method) {
        globalThis.storytellerAPI?.[method]?.(body)
        return
      }
    }

    globalThis.webkit?.messageHandlers?.[name]?.postMessage(body)
  }
  storyteller.postToNative = postToNative

  function isRectOnScreen(rect) {
    const isVerticallyWithin =
      rect.bottom >= 0 && rect.top <= window.innerHeight
    const isHorizontallyWithin =
      rect.right >= 0 && rect.left <= window.innerWidth
    return isVerticallyWithin && isHorizontallyWithin
  }

  storyteller.isEntirelyOnScreen = function isEntirelyOnScreen(element) {
    if (!element) return false
    return Array.from(element.getClientRects()).every(isRectOnScreen)
  }

  storyteller.isFirstClientRectOnScreen = function isFirstClientRectOnScreen(
    element,
  ) {
    if (!element) return false
    const rect = element.getClientRects()[0]
    return rect ? isRectOnScreen(rect) : false
  }

  storyteller.fragmentVisibility = function fragmentVisibility(id) {
    const element = document.getElementById(id)
    return element ? storyteller.isFirstClientRectOnScreen(element) : null
  }

  function scrollMetrics() {
    const scroller = document.scrollingElement || document.documentElement
    const viewportHeight = window.innerHeight
    const maxScrollTop = Math.max(0, scroller.scrollHeight - viewportHeight)
    return {
      scroller,
      viewportHeight,
      maxScrollTop,
      visibleTopProgression:
        scroller.scrollHeight > 0
          ? scroller.scrollTop / scroller.scrollHeight
          : 0,
      visibleBottomProgression:
        scroller.scrollHeight > 0
          ? (scroller.scrollTop + viewportHeight) / scroller.scrollHeight
          : 1,
    }
  }

  function scrollSmoothlyToOffset(offset) {
    const { scroller, maxScrollTop } = scrollMetrics()
    const targetScrollTop = Math.min(maxScrollTop, Math.max(0, offset))
    if (Math.abs(targetScrollTop - scroller.scrollTop) < 1) return false

    try {
      scroller.scrollTo({ top: targetScrollTop, behavior: "smooth" })
    } catch {
      scroller.scrollTop = targetScrollTop
    }
    return true
  }

  storyteller.scrollElementIntoView = function scrollElementIntoView(element) {
    if (!element) return false

    const rects = Array.from(element.getClientRects()).filter(
      (rect) => rect.width > 0 && rect.height > 0,
    )
    if (rects.length === 0) return false

    const top = Math.min(...rects.map((rect) => rect.top))
    const bottom = Math.max(...rects.map((rect) => rect.bottom))
    const { scroller, viewportHeight } = scrollMetrics()
    const viewportCenter = viewportHeight / 2
    const elementCenter = top + (bottom - top) / 2
    const deadZone = Math.min(36, Math.max(16, viewportHeight * 0.04))
    const delta = elementCenter - viewportCenter

    if (Math.abs(delta) < deadZone) return false
    return scrollSmoothlyToOffset(scroller.scrollTop + delta)
  }

  storyteller.scrollFragmentIntoView = function scrollFragmentIntoView(id) {
    return storyteller.scrollElementIntoView(document.getElementById(id))
  }

  storyteller.setCssVar = function setCssVar(name, value) {
    document.body?.style.setProperty(name, value)
  }

  storyteller.setFragmentIds = function setFragmentIds(ids) {
    storyteller.fragmentIds = Array.isArray(ids) ? ids : []
    if (!storyteller.observer) return

    for (const id of storyteller.fragmentIds) {
      const element = document.getElementById(id)
      if (element) storyteller.observer.observe(element)
    }
  }

  storyteller.isAtScrollBoundary = function isAtScrollBoundary(end) {
    const { scroller, maxScrollTop } = scrollMetrics()
    const tolerance = 1
    return end
      ? scroller.scrollTop >= maxScrollTop - tolerance
      : scroller.scrollTop <= tolerance
  }

  storyteller.scrollByViewport = function scrollByViewport(direction) {
    const { scroller, viewportHeight } = scrollMetrics()
    const delta = Math.max(96, viewportHeight * 0.65) * direction
    return scrollSmoothlyToOffset(scroller.scrollTop + delta)
  }

  storyteller.isScrollProgressionVisible = function isScrollProgressionVisible(
    progression,
  ) {
    const { visibleTopProgression, visibleBottomProgression } = scrollMetrics()
    return (
      progression >= visibleTopProgression &&
      progression <= visibleBottomProgression
    )
  }

  function snapOffset(offset, pageWidth) {
    const value = offset + 1
    return value - (value % pageWidth)
  }

  function screenPageWidth() {
    return window.orientation === 0 || window.orientation === 180
      ? screen.width
      : screen.height
  }

  storyteller.isPagedProgressionVisible = function isPagedProgressionVisible(
    currentProgression,
    progression,
  ) {
    const pageWidth = isAndroid()
      ? globalThis.Android.getViewportWidth() / window.devicePixelRatio
      : screenPageWidth()
    const documentWidth = document.scrollingElement.scrollWidth
    const currentPageStart = snapOffset(
      documentWidth * currentProgression,
      pageWidth,
    )
    const currentPageEnd = currentPageStart + pageWidth
    return (
      progression * documentWidth >= currentPageStart &&
      progression * documentWidth < currentPageEnd
    )
  }

  storyteller.getFragmentPageProportion = function getFragmentPageProportion(
    fragmentId,
  ) {
    const element = document.getElementById(fragmentId)
    if (!element) return null

    const rects = Array.from(element.getClientRects())
    if (rects.length === 0) return null

    const viewportWidth = window.innerWidth
    let visibleWidth = 0
    let totalWidth = 0
    let overflowsRight = false

    for (const rect of rects) {
      totalWidth += rect.width
      if (rect.right > viewportWidth) overflowsRight = true

      if (rect.left >= 0 && rect.right <= viewportWidth) {
        visibleWidth += rect.width
      } else if (rect.left < viewportWidth && rect.right > 0) {
        const visibleLeft = Math.max(rect.left, 0)
        const visibleRight = Math.min(rect.right, viewportWidth)
        visibleWidth += visibleRight - visibleLeft
      }
    }

    if (totalWidth === 0) return null
    return {
      crossesPage: overflowsRight,
      proportionOnCurrentPage: visibleWidth / totalWidth,
    }
  }

  storyteller.findVisibleBookmarks = function findVisibleBookmarks(bookmarks) {
    const { viewportHeight, visibleTopProgression, visibleBottomProgression } =
      scrollMetrics()
    return bookmarks
      .filter((bookmark) => {
        if (bookmark.fragment) {
          const element = document.getElementById(bookmark.fragment)
          if (element) {
            const rects = Array.from(element.getClientRects())
            const visibleRects =
              rects.length > 0 ? rects : [element.getBoundingClientRect()]
            const isVisible = visibleRects.some((rect) => {
              const isVerticallyVisible =
                rect.bottom >= 0 && rect.top <= viewportHeight
              const isHorizontallyVisible =
                rect.right >= 0 && rect.left <= window.innerWidth
              return isVerticallyVisible && isHorizontallyVisible
            })
            if (isVisible) return true
          }
        }

        if (typeof bookmark.progression === "number") {
          return (
            bookmark.progression >= visibleTopProgression &&
            bookmark.progression <= visibleBottomProgression
          )
        }
        return false
      })
      .map((bookmark) => bookmark.index)
  }

  storyteller.findBookmarksOnPage = function findBookmarksOnPage(
    currentProgression,
    progressions,
  ) {
    const maxScreenX = screenPageWidth()
    const documentWidth = document.scrollingElement.scrollWidth
    const currentPageStart = snapOffset(
      documentWidth * currentProgression,
      maxScreenX,
    )
    const currentPageEnd = currentPageStart + maxScreenX
    return progressions.filter(
      (progression) =>
        progression * documentWidth >= currentPageStart &&
        progression * documentWidth < currentPageEnd,
    )
  }

  storyteller.setCustomFontsCss = function setCustomFontsCss(css) {
    let style = document.getElementById("storyteller-custom-fonts")
    if (!style) {
      style = document.createElement("style")
      style.id = "storyteller-custom-fonts"
      document.head.appendChild(style)
    }
    style.textContent = css
  }

  const isLeafElement = (node) => node.nodeType === 1 && !node.hasChildNodes()

  function* countedNodes() {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    )
    let start = 0
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (node.nodeType !== 3 && !isLeafElement(node)) continue
      const length = node.nodeType === 3 ? node.data.length : 1
      yield { node, start, length }
      start += length
    }
  }

  function rectAt(node, offset) {
    const range = document.createRange()
    if (node.nodeType === 3) {
      range.setStart(node, offset)
      range.setEnd(node, Math.min(offset + 1, node.data.length))
    } else {
      range.selectNode(node)
    }
    return (
      Array.from(range.getClientRects()).find(
        (rect) => rect.width > 0 && rect.height > 0,
      ) ?? null
    )
  }

  function rectFromCharOffset(charOffset) {
    for (const { node, start, length } of countedNodes()) {
      if (start + length <= charOffset) continue
      for (let i = Math.max(0, charOffset - start); i < length; i++) {
        const rect = rectAt(node, i)
        if (rect) return rect
      }
    }
    return null
  }

  function isOnPage(rect) {
    if (isScroll()) {
      return rect.top >= -1 && rect.top < window.innerHeight
    }
    const center = rect.left + rect.width / 2
    return center >= 0 && center < window.innerWidth
  }

  function isScroll() {
    return (
      document.documentElement.style.getPropertyValue("--USER__view").trim() ===
      "readium-scroll-on"
    )
  }

  function firstCharOffsetOnPage() {
    for (const { node, start, length } of countedNodes()) {
      const range = document.createRange()
      range.selectNode(node)
      if (
        !Array.from(range.getClientRects()).some(
          (rect) =>
            rect.right > 0 &&
            rect.left < window.innerWidth &&
            rect.bottom > 0 &&
            rect.top < window.innerHeight,
        )
      )
        continue
      for (let i = 0; i < length; i++) {
        const rect = rectAt(node, i)
        if (rect && isOnPage(rect)) return start + i
      }
    }
    return null
  }

  function charOffsetForElement(element) {
    for (const { node, start } of countedNodes()) {
      if (node === element || element.contains(node)) return start
    }
    return null
  }

  function isCharOffsetOnPage(charOffset) {
    const rect = rectFromCharOffset(charOffset)
    return rect ? isOnPage(rect) : false
  }

  function isRtl() {
    return (
      document.body.dir.toLowerCase() === "rtl" ||
      document.documentElement.dir.toLowerCase() === "rtl"
    )
  }

  function scrollToCharOffset(charOffset) {
    const rect = rectFromCharOffset(charOffset)
    if (!rect) return false
    const scroller = document.scrollingElement
    if (isScroll()) {
      readium.scrollToPosition(
        Math.min(
          1,
          Math.max(0, (rect.top + scroller.scrollTop) / scroller.scrollHeight),
        ),
        "ltr",
      )
      return true
    }
    const rtl = isRtl()
    const x = rtl
      ? window.innerWidth - (rect.right + scroller.scrollLeft) - 2
      : rect.left + scroller.scrollLeft
    readium.scrollToPosition(
      Math.min(1, Math.max(0, x / scroller.scrollWidth)),
      rtl ? "rtl" : "ltr",
    )
    return true
  }

  let settleToken = 0
  function settle(charOffset) {
    const token = ++settleToken
    const until = performance.now() + 300
    const cancel = () => {
      settleToken++
    }
    addEventListener("touchstart", cancel, { once: true, capture: true })
    const tick = () => {
      if (token !== settleToken) return
      const rect = rectFromCharOffset(charOffset)
      if (rect && !isOnPage(rect)) scrollToCharOffset(charOffset)
      if (performance.now() < until) requestAnimationFrame(tick)
      else removeEventListener("touchstart", cancel, { capture: true })
    }
    requestAnimationFrame(tick)
  }

  storyteller.countedNodes = countedNodes
  storyteller.rectFromCharOffset = rectFromCharOffset
  storyteller.isOnPage = isOnPage
  storyteller.firstCharOffsetOnPage = firstCharOffsetOnPage
  storyteller.charOffsetForElement = charOffsetForElement
  storyteller.isCharOffsetOnPage = isCharOffsetOnPage
  storyteller.scrollToCharOffset = scrollToCharOffset

  storyteller.notifyInitialLocatorReady = function notifyInitialLocatorReady(
    expectedHref,
  ) {
    installReadium()

    let posted = false

    const decode = (value) => {
      try {
        return decodeURIComponent(value)
      } catch {
        return value
      }
    }

    const currentResourceMatches = () => {
      const expected = decode(expectedHref.split("#")[0]).replace(/^\/+/, "")
      if (!expected) return true

      const pageHref = decode(window.location.href.split("#")[0])
      return pageHref.endsWith(expected) || pageHref.endsWith(`/${expected}`)
    }

    if (!currentResourceMatches()) return

    const post = () => {
      if (posted) return
      posted = true
      postToNative("storytellerInitialLocatorReady", null)
    }

    const postAfterLayout = () =>
      requestAnimationFrame(() => requestAnimationFrame(post))

    const wrapInitialNavigationFunction = (name) => {
      if (!globalThis.readium || typeof readium[name] !== "function") return
      if (readium[name].storytellerInitialLocatorReadyWrapped) return

      const original = readium[name]
      const wrapped = function (...args) {
        const result = original.apply(this, args)
        postAfterLayout()
        return result
      }
      wrapped.storytellerInitialLocatorReadyWrapped = true
      readium[name] = wrapped
    }

    wrapInitialNavigationFunction("scrollToId")
    wrapInitialNavigationFunction("scrollToLocator")
    wrapInitialNavigationFunction("scrollToPosition")
  }

  function installReadium() {
    if (!globalThis.readium || readiumOverrideInstalled) return

    const originalScrollToLocator = readium.scrollToLocator
    readium.scrollToLocator = function scrollToLocator(locator) {
      const charOffset = locator?.locations?.charOffset
      if (typeof charOffset !== "number") {
        return originalScrollToLocator?.call(this, locator)
      }
      if (scrollToCharOffset(charOffset)) {
        settle(charOffset)
        return true
      }
      for (const id of locator.locations.fragments ?? []) {
        if (readium.scrollToId(id)) return true
      }
      const progression = locator.locations.progression
      if (!globalThis.Android && typeof progression === "number") {
        readium.scrollToPosition(progression, isRtl() ? "rtl" : "ltr")
        return true
      }
      return false
    }

    readium.findFirstVisibleLocator = function findFirstVisibleLocator() {
      let firstVisibleFragmentId = null
      let firstVisibleElement = null

      for (const fragmentId of storyteller.fragmentIds) {
        const element = document.getElementById(fragmentId)
        if (!element) continue
        if (storyteller.isFirstClientRectOnScreen(element)) {
          firstVisibleFragmentId = fragmentId
          firstVisibleElement = element
          break
        }
      }

      if (firstVisibleFragmentId !== null) {
        const charOffset = charOffsetForElement(firstVisibleElement)
        return {
          href: "#",
          type: "application/xhtml+xml",
          locations: {
            ...(charOffset === null ? {} : { charOffset }),
            cssSelector: `#${firstVisibleFragmentId}`,
            fragments: [firstVisibleFragmentId],
          },
          text: {
            highlight: firstVisibleElement.textContent,
          },
        }
      }

      const charOffset = firstCharOffsetOnPage()
      if (charOffset === null) return null

      return {
        href: "#",
        type: "application/xhtml+xml",
        locations: { charOffset },
      }
    }
    readiumOverrideInstalled = true
  }

  function addWideReadingColumns() {
    if (document.getElementById("storyteller-wide-reading-columns")) return
    const wideReadingColumns = document.createElement("style")
    wideReadingColumns.id = "storyteller-wide-reading-columns"
    wideReadingColumns.textContent =
      "@media screen and (min-width: 35em){html:root{--RS__colWidth:20em;--RS__colCount:2;}}"
    document.head.appendChild(wideReadingColumns)
  }

  function applyBodyPadding() {
    const content = document.body?.firstElementChild
    if (!content) return
    content.style.paddingLeft = "var(--st-padding-left)"
    content.style.paddingRight = "var(--st-padding-right)"
  }

  function installTouchHandlers() {
    storyteller.doubleClickTimeout = null
    storyteller.touchMoved = false

    storyteller.touchStartHandler = () => {
      storyteller.touchMoved = false
    }

    storyteller.touchMoveHandler = () => {
      storyteller.touchMoved = true
    }

    storyteller.touchEndHandler = (event) => {
      if (
        storyteller.touchMoved ||
        !document.getSelection().isCollapsed ||
        event.changedTouches.length !== 1
      )
        return

      event.bubbles = true
      event.clientX = event.changedTouches[0].clientX
      event.clientY = event.changedTouches[0].clientY
      const clone = new MouseEvent("click", event)
      event.stopImmediatePropagation()
      event.preventDefault()

      if (storyteller.doubleClickTimeout) {
        clearTimeout(storyteller.doubleClickTimeout)
        storyteller.doubleClickTimeout = null
        postToNative("storytellerDoubleClick", event.currentTarget.id)
        return
      }

      const element = event.currentTarget
      storyteller.doubleClickTimeout = setTimeout(() => {
        storyteller.doubleClickTimeout = null
        element.parentElement.dispatchEvent(clone)
      }, 350)
    }

    if (typeof IntersectionObserver === "undefined") return

    storyteller.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.addEventListener(
              "touchstart",
              storyteller.touchStartHandler,
            )
            entry.target.addEventListener(
              "touchmove",
              storyteller.touchMoveHandler,
            )
            entry.target.addEventListener(
              "touchend",
              storyteller.touchEndHandler,
            )
          } else {
            entry.target.removeEventListener(
              "touchstart",
              storyteller.touchStartHandler,
            )
            entry.target.removeEventListener(
              "touchmove",
              storyteller.touchMoveHandler,
            )
            entry.target.removeEventListener(
              "touchend",
              storyteller.touchEndHandler,
            )
          }
        })
      },
      {
        threshold: [0],
      },
    )
  }

  function install() {
    if (typeof document === "undefined" || !document.body) return

    if (!installed) {
      installed = true
      installTouchHandlers()

      if (isIOS()) {
        document.addEventListener("click", (event) => {
          if (event.target.closest("a")) return
          if (event.clientX <= window.innerWidth * 0.2) {
            postToNative("storytellerNavPrev", null)
          } else if (event.clientX >= window.innerWidth * 0.8) {
            postToNative("storytellerNavNext", null)
          } else {
            postToNative("storytellerMiddleTouch", null)
          }
        })
      }

      document.addEventListener("selectionchange", () => {
        if (document.getSelection().isCollapsed) {
          postToNative("storytellerSelectionCleared", null)
        }
      })
    }

    storyteller.setFragmentIds(
      setupOptions.fragmentIds ?? storyteller.fragmentIds,
    )
    applyBodyPadding()
    installReadium()

    if (isIOS()) {
      if (setupOptions.wideReadingColumns) addWideReadingColumns()
      if (
        setupOptions.initialHref &&
        globalThis.readium &&
        !initialLocatorReadyStarted
      ) {
        initialLocatorReadyStarted = true
        storyteller.notifyInitialLocatorReady(setupOptions.initialHref)
      }
    }
  }

  storyteller.setup = function setup(options = {}) {
    setupOptions = { ...setupOptions, ...options }
    if (typeof document === "undefined") return
    if (
      document.readyState === "loading" &&
      !installed &&
      options.platform !== "ios"
    )
      return
    install()
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading" && !isIOS()) {
      document.addEventListener("DOMContentLoaded", install, { once: true })
    } else {
      install()
    }
    if (typeof window !== "undefined")
      window.addEventListener("load", install, { once: true })
  }
})()
