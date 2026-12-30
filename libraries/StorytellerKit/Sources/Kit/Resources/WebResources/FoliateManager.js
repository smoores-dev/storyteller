import BookmarkManager from "./BookmarkManager.js"
import "./foliate-js/view.js"
import { debugLog } from "./DebugConfig.js"
import { ReaderBridge } from "./ReaderBridge.js"
import { ReaderImageClassifier } from "./ReaderImageClassifier.js"
import { SpanHighlighter } from "./SpanHighlighter.js"
import { Overlayer } from "./foliate-js/overlayer.js"

const getReadaloudCSS = ({
  activeClass,
  dimOthers,
  dimAmount,
  highlightMode,
  textItalic,
  textBold,
  foregroundColor,
  backgroundColor,
}) => {
  const rules = []
  const root = "html.storyteller-readaloud-active"
  const block = ":is(p, li, blockquote, dd, h1, h2, h3, h4, h5, h6)"
  if (dimOthers && foregroundColor) {
    const keep = Math.max(0.05, 1 - dimAmount)
    const spokenWords = `${root} .${activeClass}`
    const dimmedColor = `color-mix(in srgb, ${foregroundColor} ${(keep * 100).toFixed(0)}%, ${backgroundColor || "transparent"})`
    // Only the active rule carries the transition, so a sentence losing the
    // class dims on the same frame its highlight is pulled rather than sitting
    // at full brightness behind nothing.
    rules.push(`
    ${root} ${block}:not(.${activeClass}),
    ${root} ${block} *:not(.${activeClass}):not(.${activeClass} *) {
        color: ${dimmedColor} !important;
    }
    ${spokenWords},
    ${spokenWords} * {
        color: ${foregroundColor} !important;
        transition: color 0.25s ease;
    }`)
  }
  if (highlightMode === "text" && (textItalic || textBold)) {
    rules.push(`
    .${activeClass},
    .${activeClass} * {
        ${textItalic ? "font-style: italic !important;" : ""}
        ${textBold ? "font-weight: bold !important;" : ""}
    }`)
  }
  return rules.join("")
}

const isAppleWebKit =
  navigator.userAgent.includes("AppleWebKit") &&
  !/Chrome|Chromium|Android/.test(navigator.userAgent)

const getCSS = ({
  lineSpacing = 1.4,
  textAlign = "justify",
  hyphenate,
  mediaActiveClass,
  fontSize = 16,
  fontFamily = null,
  marginLeftRight = 8,
  wordSpacing = 0,
  letterSpacing = 0,
  paragraphSpacing = 0,
  firstLineIndent = false,
  highlightColor = "#333333",
  highlightThickness = 1.0,
  backgroundColor = null,
  foregroundColor = null,
  customCSS = null,
  readaloudDimOthers = false,
  readaloudDimAmount = 0.5,
  readaloudHighlightMode = "background",
  readaloudTextItalic = false,
  readaloudTextBold = false,
}) => {
  const activeClass = mediaActiveClass || "epub-media-overlay-active"
  const genericFamilies = ["serif", "sans-serif", "monospace"]
  const picksFont = Boolean(fontFamily) && fontFamily !== "System Default"
  const fontFamilyCSS = picksFont
    ? `font-family: ${
        genericFamilies.includes(fontFamily) ? fontFamily : `"${fontFamily}"`
      }, var(--RS__baseFontFamily);`
    : ""
  const marginLR = `max(1px, ${marginLeftRight}%)`
  const hyphenateMode = hyphenate ? "auto" : "manual"
  const rootFontSize = isAppleWebKit ? `${fontSize}px` : "1rem"
  const zoomCSS = isAppleWebKit
    ? ""
    : `:root.storyteller-reader body {
        zoom: ${(fontSize / 16) * 100}% !important;
    }`

  const backgroundColorCSS = backgroundColor
    ? `background-color: ${backgroundColor} !important;`
    : "background-color: transparent !important;"
  const backgroundGate = backgroundColor ? ":root.storyteller-user-bg" : ""
  const foregroundGate = foregroundColor ? ":root.storyteller-user-fg" : ""
  const fontGate = picksFont ? ":root.storyteller-user-font" : ""
  const themeCSS = [
    backgroundGate &&
      `${backgroundGate} {
        background-color: ${backgroundColor} !important;
      }
      ${backgroundGate} * {
        background-color: transparent !important;
      }`,
    foregroundGate &&
      `${foregroundGate} {
        color: ${foregroundColor} !important;
      }
      ${foregroundGate} *:not(a) {
        color: inherit !important;
        background-color: transparent !important;
        border-color: currentcolor !important;
      }
      ${foregroundGate} a {
        color: inherit !important;
      }
      ${foregroundGate} a:any-link {
        color: color-mix(in srgb, ${foregroundColor} 70%, transparent) !important;
      }
      ${foregroundGate} :is(h1, h2, h3, h4, h5, h6) a:any-link {
        color: inherit !important;
      }
      ${foregroundGate} svg text {
        fill: currentcolor !important;
        stroke: none !important;
      }`,
    fontGate &&
      `${fontGate} {
        ${fontFamilyCSS}
      }
      ${fontGate} * {
        font-family: revert !important;
      }`,
  ]
    .filter(Boolean)
    .join("\n")
  const root = ":root.storyteller-reader"
  const paragraphSpacingCSS =
    paragraphSpacing > 0
      ? `${root} p {
        margin-top: ${paragraphSpacing}em !important;
        margin-bottom: ${paragraphSpacing}em !important;
      }`
      : ""
  const firstLineIndentCSS = firstLineIndent
    ? `${root} p:not(${EXCLUDED_PARAGRAPHS}) {
        text-indent: 1.4em !important;
      }
      ${root} p * {
        text-indent: 0 !important;
      }`
    : ""

  return `
    @namespace epub "http://www.idpf.org/2007/ops";
    html {
        color-scheme: light dark;
        -webkit-text-size-adjust: 100% !important;
        text-size-adjust: 100% !important;
    }
    ${themeCSS}
    @media (prefers-color-scheme: dark) {
        a:link {
            color: lightblue;
        }
    }
    body {
        padding-left: ${marginLR} !important;
        padding-right: ${marginLR} !important;
        ${backgroundColorCSS}
    }
    ${root} body > :is(div, section, article, main):only-child {
        margin-left: auto !important;
        margin-right: auto !important;
    }
    ${root} {
        font-size: ${rootFontSize} !important;
        line-height: ${lineSpacing} !important;
    }
    ${root} :is(body, p, li, div) {
        line-height: ${lineSpacing} !important;
    }
    ${root} :is(body, p, li, div, dd) {
        -webkit-hyphens: ${hyphenateMode} !important;
        -moz-hyphens: ${hyphenateMode} !important;
        -ms-hyphens: ${hyphenateMode} !important;
        -epub-hyphens: ${hyphenateMode} !important;
        hyphens: ${hyphenateMode} !important;
    }
    ${root} :is(h1, h2, h3, h4, h5, h6, p, li, div, dt, dd) {
        word-spacing: ${wordSpacing}em !important;
        letter-spacing: ${letterSpacing}em !important;
    }
    p, li, blockquote, dd {
        text-align: ${textAlign};
    }
    ${root} :is(p, li, blockquote, dd) {
        -webkit-hyphenate-limit-before: 3;
        -webkit-hyphenate-limit-after: 2;
        -webkit-hyphenate-limit-lines: 2;
        hanging-punctuation: allow-end last;
        widows: 2 !important;
        orphans: 2 !important;
    }
    ${root} :is(p, li, div, pre, dd, h4, h5, h6) {
        font-size: 1rem !important;
    }
    ${root} :is(h1, h2, h3, h4, h5, h6) {
        margin-left: auto !important;
        margin-right: auto !important;
    }
    ${root} h1 {
        font-size: 1.728rem !important;
    }
    ${root} h2 {
        font-size: 1.44rem !important;
    }
    ${root} h3 {
        font-size: 1.2rem !important;
    }
    ${root} :is(h1, h2, h3, h4, h5, h6) a:any-link {
        text-decoration: none !important;
    }
    ${root} small {
        font-size: smaller !important;
    }
    ${root} :is(sub, sup) {
        font-size: 67.5% !important;
    }
    ${zoomCSS}
    .storyteller-align { text-align: ${textAlign} !important; }
    [align="left"] { text-align: left; }
    [align="right"] { text-align: right; }
    [align="center"] { text-align: center; }
    [align="justify"] { text-align: justify; }
    pre {
        white-space: pre-wrap !important;
    }
    aside[epub|type~="endnote"],
    aside[epub|type~="footnote"],
    aside[epub|type~="note"],
    aside[epub|type~="rearnote"] {
        display: none;
    }
    .${activeClass},
    .${activeClass} * {
        background-color: transparent !important;
        color: inherit !important;
    }
    ${getReadaloudCSS({
      activeClass,
      dimOthers: readaloudDimOthers,
      dimAmount: readaloudDimAmount,
      highlightMode: readaloudHighlightMode,
      textItalic: readaloudTextItalic,
      textBold: readaloudTextBold,
      foregroundColor,
      backgroundColor,
    })}
    /* Highlight z-index layering: text floats above SVG overlay */
    p, span, em, strong, i, b, a, div, li, h1, h2, h3, h4, h5, h6, blockquote, dd, dt, pre, code, td, th, caption, label, figcaption {
        position: relative !important;
        z-index: 1 !important;
    }
    ${paragraphSpacingCSS}
    ${firstLineIndentCSS}
    ${customCSS || ""}
`
}

const SHEET_PATHS = [
  "readium-css/ReadiumCSS-before.css",
  "readium-css/ReadiumCSS-default.css",
  "readium-css/rtl/ReadiumCSS-before.css",
  "readium-css/rtl/ReadiumCSS-default.css",
  "readium-css/cjk-horizontal/ReadiumCSS-before.css",
  "readium-css/cjk-horizontal/ReadiumCSS-default.css",
  "readium-css/cjk-vertical/ReadiumCSS-before.css",
  "readium-css/cjk-vertical/ReadiumCSS-default.css",
]

const sheets = new Map()

async function loadSheet(path) {
  if (sheets.has(path)) return sheets.get(path)
  const response = await fetch(new URL(path, import.meta.url))
  if (!response.ok && response.status !== 0) {
    throw new Error(`could not load ${path}: ${response.status}`)
  }
  const text = await response.text()
  sheets.set(path, text)
  return text
}

async function loadSheets() {
  await Promise.all(SHEET_PATHS.map(loadSheet))
}

const EXCLUDED_PARAGRAPHS = "blockquote p, figcaption p, header p, hgroup p"

const DEFAULTS_LAYER = "storyteller-epub-defaults"

function layeredDefaults(css) {
  const withoutNamespaces = css.replace(
    /^(\s*\/\*[\s\S]*?\*\/)?(\s*@namespace[^;]*;)+/,
    "",
  )
  return `@layer ${DEFAULTS_LAYER} {\n${withoutNamespaces}\n}\n`
}

function directionVariant(doc, bookLanguage) {
  const el = doc.documentElement
  const raw =
    el.getAttribute("lang") ?? el.getAttribute("xml:lang") ?? bookLanguage
  if (!raw) return null

  let lang
  try {
    lang = new Intl.Locale(raw).language
  } catch {
    return null
  }

  const { writingMode } = doc.defaultView.getComputedStyle(doc.body)
  const vertical =
    writingMode === "vertical-rl" || writingMode === "vertical-lr"

  if (["zh", "ja", "ko", "mn"].includes(lang)) {
    return vertical ? "cjk-vertical" : "cjk-horizontal"
  }
  if (["ar", "fa", "he"].includes(lang)) return "rtl"
  return null
}

/**
 * FoliateManager - Thin wrapper around foliate-view
 *
 * Design principles:
 * - NO business logic or decision-making (Swift's job)
 * - Minimal state (view reference + current styles)
 * - Query foliate state when Swift asks
 * - Execute commands from Swift
 * - Report events to Swift
 */
class FoliateManager {
  #view
  #imageFilter = new ReaderImageClassifier()
  #fontSize = 20
  #fontFamily = "System Default"
  #lineSpacing = 1.4
  #isDarkMode = false
  #marginLeftRight = 0
  #marginTop = 6
  #marginBottom = 4
  #wordSpacing = 0
  #letterSpacing = 0
  #paragraphSpacing = 0
  #firstLineIndent = false
  #textAlign = "justify"
  #highlightColor = "#333333"
  #highlightThickness = 1.0
  #backgroundColor = null
  #foregroundColor = null
  #customCSS = null
  #readaloudOverlayers = new Map()
  #readaloudHighlightMode = "background"
  #readaloudDimOthers = false
  #readaloudDimAmount = 0.5
  #readaloudHighlightFade = 0
  #readaloudTextItalic = false
  #readaloudTextBold = false
  #readaloudUnderlineStyle = "solid"
  #playbackActive = false
  #lastDoubleClickAt = 0
  #readaloudSpanHighlighter = new SpanHighlighter()
  #lastSpanHighlightedElement = null
  #lastSpanHighlightedColor = null
  #singleColumnMode = false
  #scrollingMode = false
  #disableReaderAnimations = false
  #hasAudioNarration = false
  #enableMarginClickNavigation = true
  #bridge = new ReaderBridge({
    readFacts: (playhead) => this.#readingFacts(playhead),
    execute: (request) => this.#executeReadingCommand(request),
    post: (snapshot) =>
      window.webkit?.messageHandlers?.ReadingState?.postMessage(snapshot),
  })
  #lastRelocateRange = null
  #highlightedElement = null
  #highlightedSectionIndex = null
  #resizeHandler = null
  #pendingHighlight = null
  #bookmarkManager = (() => {
    console.log("[FoliateManager] Creating BookmarkManager instance")
    return new BookmarkManager()
  })()

  async open(file) {
    debugLog("FoliateManager", "open() called with file:", file.name)

    await loadSheets()
    this.#view = document.createElement("foliate-view")
    this.#view.setAttribute("flow", "paginated")

    const container = document.getElementById("reader-container")
    container.appendChild(this.#view)

    debugLog("FoliateManager", "Setting up event listeners")
    this.#attachEventListeners()

    debugLog("FoliateManager", "Opening file in foliate-view...")
    await this.#view.open(file)

    this.#bridge.ready = true
    this.#bookmarkManager.setView(this.#view)

    debugLog("FoliateManager", "Book opened, reporting structure to Swift")
    await this.#reportBookStructureReady()

    debugLog("FoliateManager", "Initialization complete")
  }

  #attachEventListeners() {
    this.#view.addEventListener("link", (event) => {
      event.preventDefault()
      this.#requestReadingNavigation({
        kind: "href",
        value: event.detail.href,
      })
    })
    this.#view.addEventListener("relocate", ({ detail }) => {
      this.#reportRelocate(detail)
    })
    this.#view.addEventListener("interaction", ({ detail }) =>
      this.#bridge.interaction(detail),
    )

    let clickTimer = null

    this.#view.addEventListener("load", ({ detail }) => {
      const { doc, index } = detail
      if (doc) {
        this.#imageFilter.attach(doc)
        let isDragging = false

        doc.addEventListener(
          "touchmove",
          (event) => {
            const selection = doc.getSelection?.()
            if (selection && !selection.isCollapsed) {
              event.stopPropagation()
            }
          },
          { capture: true },
        )

        doc.addEventListener(
          "keydown",
          (event) => {
            this.#handleKeyDown(event)
          },
          { capture: true },
        )

        doc.addEventListener("mousedown", () => {
          isDragging = false
        })

        doc.addEventListener("mousemove", (e) => {
          if (e.buttons === 1) {
            isDragging = true
          }
        })

        doc.addEventListener("click", (event) => {
          if (event.target.closest?.("a[href]")) return
          if (clickTimer !== null && event.detail > 1) {
            clearTimeout(clickTimer)
            clickTimer = null
            this.#handleDoubleClick(event, index, doc)
            return
          }

          if (isDragging) {
            isDragging = false
            return
          }

          const selection = doc.getSelection?.()
          if (selection && !selection.isCollapsed) {
            return
          }

          const timer = setTimeout(() => {
            if (clickTimer === timer) clickTimer = null
            const selectionNow = doc.getSelection?.()
            if (selectionNow && !selectionNow.isCollapsed) {
              return
            }
            this.#handleSingleClick(event)
          }, 300)
          clickTimer = timer
        })

        doc.addEventListener("dblclick", (event) => {
          if (clickTimer) {
            clearTimeout(clickTimer)
            clickTimer = null
          }

          this.#handleDoubleClick(event, index, doc)
        })

        this.#markAlignableText(doc)
        this.#bookmarkManager.setupSection(index, doc)
        this.#applyStylesToRenderer()
      }
    })

    debugLog("FoliateManager", "Event listeners attached")
  }

  // Books set text-align on their own classes, which outranks a bare element
  // selector, so the alignment setting alone can never win. Tag the elements
  // whose current alignment is not an explicit center/right, and let the
  // tagged rule carry !important; anything the book deliberately centers
  // (chapter heads, scene breaks) keeps its alignment.
  #markAlignableText(doc) {
    const win = doc.defaultView
    if (!win) return

    for (const el of doc.querySelectorAll("p, li, blockquote, dd")) {
      const align = win.getComputedStyle(el).textAlign
      if (align === "center" || align === "right" || align === "end") continue
      el.classList.add("storyteller-align")
    }
  }

  #requestReadingNavigation(target) {
    window.webkit?.messageHandlers?.ReadingNavigate?.postMessage({
      documentID: this.#bridge.documentID,
      target,
    })
  }

  #handleKeyDown(event) {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    )
      return

    const target = event.target
    const tagName = target?.tagName?.toLowerCase?.()
    if (
      target?.isContentEditable ||
      tagName === "input" ||
      tagName === "textarea" ||
      tagName === "select"
    ) {
      return
    }

    // Forward arrow keys to Swift for page navigation.
    // Preserve physical direction, matching SwiftUI key handling.
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault()
      event.stopPropagation()
      window.webkit?.messageHandlers?.MarginClickNav?.postMessage({
        documentID: this.#bridge.documentID,
        direction: event.key === "ArrowLeft" ? "left" : "right",
      })
      return
    }

    // iPad: up/down skip a sentence for readalouds, matching macOS arrow keys
    // (Swift handlePrevSentence/handleNextSentence via SentenceSkip). Gated to
    // audio narration only, and works in both paginated and scrolling modes -
    // unlike the macOS-only block below, which is restricted to scrolling mode
    // because that is the only case where macOS needs JS to intercept up/down
    // before the page scrolls. Touch-gated so macOS keeps its native onKeyPress.
    if (
      navigator.maxTouchPoints > 0 &&
      this.#hasAudioNarration &&
      (event.key === "ArrowUp" || event.key === "ArrowDown")
    ) {
      event.preventDefault()
      event.stopPropagation()
      window.webkit?.messageHandlers?.SentenceSkip?.postMessage({
        documentID: this.#bridge.documentID,
        direction: event.key === "ArrowUp" ? "previous" : "next",
      })
      return
    }

    const navigationKeys = {
      PageDown: { kind: "next" },
      PageUp: { kind: "previous" },
      Home: { kind: "fraction", fraction: 0 },
      End: { kind: "fraction", fraction: 1 },
    }
    if (navigationKeys[event.key]) {
      event.preventDefault()
      event.stopPropagation()
      this.#requestReadingNavigation(navigationKeys[event.key])
      return
    }
    if (
      this.#scrollingMode &&
      !this.#hasAudioNarration &&
      (event.key === "ArrowUp" || event.key === "ArrowDown")
    ) {
      event.preventDefault()
      event.stopPropagation()
      this.#requestReadingNavigation({
        kind: event.key === "ArrowUp" ? "scrollUp" : "scrollDown",
      })
      return
    }

    if (!this.#scrollingMode || !this.#hasAudioNarration) return
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return

    event.preventDefault()
    event.stopPropagation()

    window.webkit?.messageHandlers?.SentenceSkip?.postMessage({
      documentID: this.#bridge.documentID,
      direction: event.key === "ArrowUp" ? "previous" : "next",
    })
  }

  #reportRelocate(detail) {
    debugLog("trace", "[FM2] Relocate event")

    if (!detail || !detail.cfi) {
      console.warn("[FM2] Relocate event missing detail or CFI")
      return
    }

    this.#bookmarkManager.redrawAllOverlayers()

    this.#lastRelocateRange = detail.range || null
    debugLog(
      "trace",
      "[FM2] Stored relocate range:",
      this.#lastRelocateRange ? "available" : "null",
    )

    const sectionIndex = detail.section?.current
    const isScrolled = this.#view?.renderer?.scrolled === true
    const rawPage = isScrolled ? null : this.#view?.renderer?.page
    const rawPages = isScrolled ? null : this.#view?.renderer?.pages

    const textPages =
      typeof rawPages === "number" && Number.isFinite(rawPages) && rawPages > 0
        ? Math.max(1, Math.round(rawPages - 2))
        : null

    const pageIndex =
      typeof rawPage === "number" &&
      Number.isFinite(rawPage) &&
      textPages != null
        ? Math.max(0, Math.min(textPages - 1, Math.round(rawPage - 1))) + 1
        : null

    const totalPages = textPages

    // Let the toolbar dismiss itself only on a genuine page/section move; the
    // "anchor" / "snap" relocate stream that fires while selecting must not.
    this.#bookmarkManager.handleRelocate(`${sectionIndex}:${pageIndex}`)

    const href =
      sectionIndex != null
        ? this.#view?.book?.sections?.[sectionIndex]?.id || null
        : null

    debugLog(
      "overlay",
      "[FM2] Relocate - section:",
      sectionIndex,
      "page:",
      pageIndex,
      "/",
      totalPages,
      "href:",
      href,
    )

    let bookFraction = detail.fraction
    if (
      !Number.isFinite(bookFraction) &&
      detail.section?.current != null &&
      detail.section?.total > 0
    ) {
      bookFraction = detail.section.current / detail.section.total
    }

    let chapterFraction = null
    const sectionFractions = this.#view?.getSectionFractions?.() || []
    if (Number.isFinite(detail.fraction) && sectionIndex != null) {
      const sectionStart = sectionFractions[sectionIndex] || 0
      const sectionEnd = sectionFractions[sectionIndex + 1] || 1
      const sectionSize = sectionEnd - sectionStart
      chapterFraction =
        sectionSize > 0 ? (detail.fraction - sectionStart) / sectionSize : 0
    }

    const payload = {
      sectionIndex: sectionIndex,
      pageIndex: pageIndex,
      totalPages: totalPages,
      href: href,
      cfi: detail.cfi,
      fraction: bookFraction,
      chapterFraction: chapterFraction,
      title: detail.tocItem?.label || null,
      flow: isScrolled ? "scrolled" : "paginated",
      reason: detail.reason || null,
    }

    this.#bridge.relocate(payload)

    // Reflow changes sentence geometry without necessarily changing the
    // highlight. Refresh native page-turn timing from the settled viewport.
    if (detail.reason === "anchor" && !this.#pendingHighlight)
      this.#reportHighlightVisibility()

    if (this.#pendingHighlight) {
      const pending = this.#pendingHighlight
      const { sectionIndex: pendingSectionIndex, textId } = pending
      debugLog(
        "FoliateManager",
        `Checking pending highlight: section=${pendingSectionIndex}, textId=${textId}`,
      )
      setTimeout(() => {
        // A newer highlight or a clear replaced this request.
        if (this.#pendingHighlight !== pending) return
        this.highlightFragment(pendingSectionIndex, textId)
      }, 50)
    }
  }

  #reportBookStructureReady() {
    const bookSections = this.#view?.book?.sections || []

    const sections = bookSections.map((section, index) => {
      return {
        index: index,
        id: section.id,
        label: null,
        level: null,
        linear: section.linear ?? null,
        mediaOverlay: [],
      }
    })

    debugLog(
      "FoliateManager",
      "Book structure ready -",
      sections.length,
      "sections",
    )

    const payload = {
      sections,
      isRtl: this.#view?.book?.dir === "rtl",
    }
    window.webkit?.messageHandlers?.BookStructureReady?.postMessage(payload)
  }

  #reportOverlayToggle() {
    window.webkit?.messageHandlers?.OverlayToggled?.postMessage({})
  }

  #handleSingleClick(event) {
    if (!this.#enableMarginClickNavigation) {
      this.#reportOverlayToggle()
      return
    }

    const pageWidth = this.#singleColumnMode
      ? window.innerWidth
      : Math.floor(window.innerWidth / 2)

    const marginZonePercent = 0.15
    const leftZone = pageWidth * marginZonePercent
    const rightZone = pageWidth * (1 - marginZonePercent)
    const clickX = event.clientX % pageWidth

    if (clickX < leftZone) {
      this.#handleMarginClickNavigation("left")
    } else if (clickX > rightZone) {
      this.#handleMarginClickNavigation("right")
    } else {
      this.#reportOverlayToggle()
    }
  }

  #handleMarginClickNavigation(direction) {
    if (!this.#view) {
      console.warn("[FM2] Margin click navigation but view not initialized")
      return
    }

    const isRtl = this.#view?.book?.dir === "rtl"
    const effectiveDirection = isRtl
      ? direction === "left"
        ? "right"
        : "left"
      : direction

    // Let the session resolve the navigation target.
    window.webkit?.messageHandlers?.MarginClickNav?.postMessage({
      documentID: this.#bridge.documentID,
      direction: effectiveDirection,
    })
  }

  goLeft(animated = true) {
    return this.#view?.goLeft(animated, true)
  }
  goRight(animated = true) {
    return this.#view?.goRight(animated, true)
  }

  presentReading({
    documentID,
    playing,
    highlight,
    follow,
    anchor,
    suppressSelection = false,
  }) {
    if (documentID !== this.#bridge.documentID) return false
    for (const { doc } of this.#view?.renderer?.getContents?.() ?? []) {
      const id = "storyteller-scroll-browse-selection"
      const existing = doc.getElementById(id)
      if (suppressSelection && !existing) {
        const style = doc.createElement("style")
        style.id = id
        style.textContent =
          "* { user-select: none !important; -webkit-user-select: none !important; }"
        doc.head.append(style)
        doc.getSelection?.()?.removeAllRanges()
      } else if (!suppressSelection) existing?.remove()
    }
    this.setPlaybackActive(playing)
    if (highlight && anchor)
      this.highlightFragment(anchor.sectionIndex, anchor.textId, false)
    else this.clearHighlight()
    if (follow && anchor)
      this.setReflowAnchor(anchor.sectionIndex, anchor.textId)
    return true
  }

  readingSnapshot(playhead = null) {
    return this.#bridge.snapshot(playhead)
  }
  readingCommand(request) {
    return this.#bridge.dispatch(request)
  }
  acknowledgeReading(documentID, commandID, gestureID) {
    this.#bridge.acknowledge(documentID, commandID, gestureID)
  }

  #readingFacts(playhead) {
    const renderer = this.#view?.renderer
    const measurements = this.#measureElements()
    const visible = measurements?.filter(
      ([, geometry]) => geometry?.visibleArea > 0,
    )
    let visibility = null
    if (playhead && renderer && measurements) {
      const content = renderer
        .getContents?.()
        .find((x) => x.index === playhead.sectionIndex)
      const el = content?.doc?.getElementById(playhead.textId)
      const geometry = el
        ? this.#getElementPageInfo(el, content.doc, renderer)
        : null
      visibility = {
        ...playhead,
        visible: content ? (geometry ? geometry.visibleArea > 0 : null) : false,
        visibleRatio:
          geometry?.forwardArea != null
            ? geometry.visibleArea /
              (geometry.visibleArea + geometry.forwardArea || 1)
            : null,
        offScreenRatio:
          geometry?.forwardArea != null
            ? geometry.forwardArea /
              (geometry.visibleArea + geometry.forwardArea || 1)
            : null,
      }
    }
    return {
      navigationBlocked: renderer?.idle === false,
      visibleIDs: visible?.map(([id]) => id) ?? null,
      fullyVisibleIDs:
        visible
          ?.filter(([, geometry]) => geometry.visibleArea >= geometry.totalArea)
          .map(([id]) => id) ?? null,
      playhead: visibility,
    }
  }

  async #executeReadingCommand(request) {
    const view = this.#view
    const renderer = view?.renderer
    if (!renderer) throw new Error("Reader has no renderer")
    let resolved = null
    let status = null
    switch (request.kind) {
      case "next":
        status = await view.next(undefined, request.animated !== false, true)
        break
      case "previous":
        status = await view.prev(undefined, true, true)
        break
      case "scrollUp":
        status = await view.prev(40, true, true)
        break
      case "scrollDown":
        status = await view.next(40, true, true)
        break
      case "left":
        status = await view.goLeft(true, true)
        break
      case "right":
        status = await view.goRight(request.animated !== false, true)
        break
      case "href":
      case "cfi":
        resolved = view.resolveNavigation(request.value)
        await renderer.goTo({ ...resolved, smooth: false })
        break
      case "section":
        if (
          !Number.isInteger(request.sectionIndex) ||
          !view.book.sections[request.sectionIndex]
        )
          throw new Error("Invalid section")
        await view.goToFractionInSection(
          request.sectionIndex,
          request.fraction ?? 0,
        )
        break
      case "image":
        await this.goToImage(request.sectionIndex, request.value)
        break
      case "fraction":
        if (
          !Number.isFinite(request.fraction) ||
          request.fraction < 0 ||
          request.fraction > 1
        )
          throw new Error("Invalid fraction")
        await view.goToFraction(request.fraction)
        break
      case "anchor": {
        const visibility = this.#readingFacts(request).playhead
        if (!renderer.scrolled && visibility?.visible === true)
          return "completed"
        const href = view.book.sections[request.sectionIndex]?.id
        if (!href) throw new Error("Invalid playhead section")
        resolved = view.resolveNavigation(`${href}#${request.textId}`)
        await renderer.goTo({ ...resolved, smooth: renderer.scrolled })
        break
      }
      default:
        throw new Error(`Unknown reading command: ${request.kind}`)
    }
    if (status && status !== "completed") return status
    while (renderer.scrolled && renderer.idle === false)
      await new Promise(requestAnimationFrame)
    if (status) return status
    // Wait for layout before measuring the destination.
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    )
    const location = this.#bridge.location
    if (!location) throw new Error("Renderer did not report its destination")
    if (
      request.kind === "section" &&
      location.sectionIndex !== request.sectionIndex
    )
      throw new Error("Wrong section")
    if (resolved && location.sectionIndex !== resolved.index)
      throw new Error("Destination was not reached")
    if (request.kind === "anchor") {
      if (this.#readingFacts(request).playhead?.visible !== true)
        throw new Error("Playhead is not visible")
    } else if (resolved && typeof resolved.anchor === "function") {
      const content = renderer
        .getContents?.()
        .find((x) => x.index === resolved.index)
      const anchor = content?.doc && resolved.anchor(content.doc)
      if (
        anchor == null ||
        (typeof anchor !== "number" &&
          !this.#isTargetVisible(anchor, content.doc, renderer))
      )
        throw new Error("Target is not visible")
    }
    return "completed"
  }

  goTo(href) {
    debugLog("FoliateManager", "goTo() - href:", href)
    if (!this.#view) {
      console.warn("[FM2] goTo() called but view not initialized")
      return
    }
    this.#view.goTo(href)
  }

  async goToImage(sectionIndex, filename) {
    debugLog("FoliateManager", `goToImage(${sectionIndex}, ${filename})`)
    if (!this.#view) {
      console.warn("[FM2] goToImage() called but view not initialized")
      return
    }
    await this.#view.goToFractionInSection(sectionIndex, 0)
    const contents = this.#view.renderer?.getContents?.() || []
    for (const { doc, index } of contents) {
      if (index !== sectionIndex || !doc) continue
      for (const img of doc.querySelectorAll("img, image")) {
        const src =
          img.getAttribute("data-original-src") ||
          img.getAttribute("src") ||
          img.getAttribute("xlink:href") ||
          img.getAttribute("href") ||
          ""
        if (src.split("#")[0].split("/").pop() !== filename) continue
        const range = doc.createRange()
        range.selectNode(img)
        const cfi = this.#view.getCFI(index, range)
        if (!cfi) throw new Error("Image has no reading location")
        await this.#view.goTo(cfi)
        return
      }
    }
    throw new Error("Requested image was not found")
  }

  async goToFractionInSection(sectionIndex, fraction) {
    debugLog(
      "FoliateManager",
      `goToFractionInSection(${sectionIndex}, ${fraction})`,
    )
    if (!this.#view) {
      console.warn(
        "[FM2] goToFractionInSection() called but view not initialized",
      )
      return
    }
    if (typeof sectionIndex !== "number" || typeof fraction !== "number") {
      console.warn("[FM2] goToFractionInSection() - invalid parameters")
      return
    }
    await this.#view.goToFractionInSection(sectionIndex, fraction)
  }

  async goToBookFraction(bookFraction) {
    debugLog("FoliateManager", `goToBookFraction(${bookFraction})`)
    if (!this.#view) {
      console.warn("[FM2] goToBookFraction() called but view not initialized")
      return
    }

    const sectionFractions = this.#view?.getSectionFractions?.() || []

    if (bookFraction <= 0) {
      return this.goToFractionInSection(0, 0)
    }
    if (bookFraction >= 1) {
      const lastIdx = Math.max(0, sectionFractions.length - 2)
      return this.goToFractionInSection(lastIdx, 1)
    }

    let sectionIndex = sectionFractions.findIndex((x) => x > bookFraction) - 1
    if (sectionIndex < 0) sectionIndex = 0

    const sectionStart = sectionFractions[sectionIndex] || 0
    const sectionEnd = sectionFractions[sectionIndex + 1] || 1
    const sectionSize = sectionEnd - sectionStart
    const fractionInSection =
      sectionSize > 0 ? (bookFraction - sectionStart) / sectionSize : 0

    return this.goToFractionInSection(sectionIndex, fractionInSection)
  }

  getCurrentLocation() {
    if (!this.#view) {
      console.warn("[FM2] getCurrentLocation() called but view not initialized")
      return null
    }

    const pageIndex = this.#view.renderer?.page
    const fraction = this.#view.renderer?.getOverallProgress?.()

    debugLog(
      "FoliateManager",
      "getCurrentLocation() - page:",
      pageIndex,
      "fraction:",
      fraction,
    )

    return {
      pageIndex: pageIndex,
      fraction: fraction,
    }
  }

  updateStyles(jsonString) {
    // Don't log full jsonString - customCSS contains huge base64 font data
    try {
      const parsed = JSON.parse(jsonString)
      const { customCSS, ...rest } = parsed
      debugLog(
        "FoliateManager",
        "updateStyles()",
        rest,
        customCSS ? `[customCSS: ${customCSS.length} chars]` : "",
      )
    } catch {
      debugLog("FoliateManager", "updateStyles() - parse failed")
    }

    if (!this.#view) {
      console.warn("[FM2] updateStyles() called but view not initialized")
      return
    }

    let styles
    try {
      styles = JSON.parse(jsonString)
    } catch (error) {
      console.error("[FM2] Failed to parse styles JSON:", error)
      return
    }

    if (styles.fontSize !== undefined && styles.fontSize !== null) {
      this.#fontSize = styles.fontSize
    }
    if (styles.fontFamily !== undefined && styles.fontFamily !== null) {
      this.#fontFamily = styles.fontFamily
    }
    if (styles.lineSpacing !== undefined && styles.lineSpacing !== null) {
      this.#lineSpacing = styles.lineSpacing
    }
    if (styles.isDarkMode !== undefined && styles.isDarkMode !== null) {
      this.#isDarkMode = styles.isDarkMode
    }
    if (
      styles.marginLeftRight !== undefined &&
      styles.marginLeftRight !== null
    ) {
      this.#marginLeftRight = styles.marginLeftRight
    }
    if (
      styles.marginTopBottom !== undefined &&
      styles.marginTopBottom !== null
    ) {
      this.#marginTop = styles.marginTopBottom
      this.#marginBottom = styles.marginTopBottom
    }
    if (styles.marginTop !== undefined && styles.marginTop !== null) {
      this.#marginTop = styles.marginTop
    }
    if (styles.marginBottom !== undefined && styles.marginBottom !== null) {
      this.#marginBottom = styles.marginBottom
    }
    if (styles.wordSpacing !== undefined && styles.wordSpacing !== null) {
      this.#wordSpacing = styles.wordSpacing
    }
    if (styles.letterSpacing !== undefined && styles.letterSpacing !== null) {
      this.#letterSpacing = styles.letterSpacing
    }
    if (
      styles.paragraphSpacing !== undefined &&
      styles.paragraphSpacing !== null
    ) {
      this.#paragraphSpacing = styles.paragraphSpacing
    }
    if (
      styles.firstLineIndent !== undefined &&
      styles.firstLineIndent !== null
    ) {
      this.#firstLineIndent = styles.firstLineIndent
    }
    if (styles.textAlign !== undefined && styles.textAlign !== null) {
      this.#textAlign = styles.textAlign
    }
    if (styles.highlightColor !== undefined && styles.highlightColor !== null) {
      this.#highlightColor = styles.highlightColor
      this.#refreshReadaloudHighlight()
    }
    if (
      styles.highlightThickness !== undefined &&
      styles.highlightThickness !== null
    ) {
      this.#highlightThickness = styles.highlightThickness
      this.#bookmarkManager.setHighlightThickness(styles.highlightThickness)
    }
    if (
      styles.readaloudHighlightMode !== undefined &&
      styles.readaloudHighlightMode !== null
    ) {
      this.#readaloudHighlightMode = styles.readaloudHighlightMode
      this.#refreshReadaloudHighlight()
    }
    if (styles.readaloudDimOthers != null) {
      this.#readaloudDimOthers = styles.readaloudDimOthers
    }
    if (styles.readaloudDimAmount != null) {
      this.#readaloudDimAmount = styles.readaloudDimAmount
    }
    if (styles.readaloudHighlightFade != null) {
      this.#readaloudHighlightFade = styles.readaloudHighlightFade
    }
    if (styles.readaloudTextItalic != null) {
      this.#readaloudTextItalic = styles.readaloudTextItalic
    }
    if (styles.readaloudTextBold != null) {
      this.#readaloudTextBold = styles.readaloudTextBold
    }
    if (styles.readaloudUnderlineStyle != null) {
      this.#readaloudUnderlineStyle = styles.readaloudUnderlineStyle
    }
    if ("backgroundColor" in styles) {
      this.#backgroundColor = styles.backgroundColor
    }
    if ("foregroundColor" in styles) {
      this.#foregroundColor = styles.foregroundColor
    }
    if ("customCSS" in styles) {
      this.#customCSS = styles.customCSS
    }
    if (
      styles.singleColumnMode !== undefined &&
      styles.singleColumnMode !== null
    ) {
      this.#singleColumnMode = styles.singleColumnMode
    }
    if (styles.scrollingMode !== undefined && styles.scrollingMode !== null) {
      this.#scrollingMode = styles.scrollingMode
    }
    if (
      styles.disableReaderAnimations !== undefined &&
      styles.disableReaderAnimations !== null
    ) {
      this.#disableReaderAnimations = styles.disableReaderAnimations
    }
    if (
      styles.hasAudioNarration !== undefined &&
      styles.hasAudioNarration !== null
    ) {
      this.#hasAudioNarration = styles.hasAudioNarration
    }
    if (
      styles.enableMarginClickNavigation !== undefined &&
      styles.enableMarginClickNavigation !== null
    ) {
      this.#enableMarginClickNavigation = styles.enableMarginClickNavigation
    }
    if (
      styles.userHighlightMode !== undefined &&
      styles.userHighlightMode !== null
    ) {
      this.#bookmarkManager.setHighlightMode(styles.userHighlightMode)
    }

    this.#imageFilter.updateColors(this.#backgroundColor, this.#foregroundColor)
    this.#applyStylesToRenderer()
    this.#refreshReadaloudHighlight()
  }

  #getBeforeStylesheet() {
    const doc = this.#view?.renderer?.getContents?.()[0]?.doc
    const variant = doc?.body
      ? directionVariant(doc, this.#view?.book?.metadata?.language?.[0])
      : null

    const prefix = variant ? `readium-css/${variant}` : "readium-css"

    const before = sheets.get(`${prefix}/ReadiumCSS-before.css`)
    const defaults = sheets.get(`${prefix}/ReadiumCSS-default.css`)
    return `${before}\n${layeredDefaults(defaults)}`
  }

  #applyStylesToRenderer() {
    if (!this.#view.renderer) {
      console.warn("[FM2] No renderer found, cannot apply styles")
      return
    }

    const mediaActiveClass =
      this.#view?.book?.media?.activeClass || "epub-media-overlay-active"

    debugLog("FoliateManager", "Applying styles to renderer:", {
      fontSize: this.#fontSize,
      fontFamily: this.#fontFamily,
      backgroundColor: this.#backgroundColor,
      foregroundColor: this.#foregroundColor,
    })

    for (const { doc } of this.#view.renderer.getContents?.() || []) {
      const rootEl = doc?.documentElement
      if (!rootEl) continue
      rootEl.classList.add("storyteller-reader")
      rootEl.classList.toggle(
        "storyteller-user-bg",
        Boolean(this.#backgroundColor),
      )
      rootEl.classList.toggle(
        "storyteller-user-fg",
        Boolean(this.#foregroundColor),
      )
      rootEl.classList.toggle(
        "storyteller-user-font",
        Boolean(this.#fontFamily) && this.#fontFamily !== "System Default",
      )
    }

    this.#view.renderer.setStyles?.([
      this.#getBeforeStylesheet(),
      getCSS({
        lineSpacing: this.#lineSpacing,
        textAlign: this.#textAlign,
        hyphenate: true,
        mediaActiveClass,
        fontSize: this.#fontSize,
        fontFamily: this.#fontFamily,
        marginLeftRight: this.#marginLeftRight,
        wordSpacing: this.#wordSpacing,
        letterSpacing: this.#letterSpacing,
        paragraphSpacing: this.#paragraphSpacing,
        firstLineIndent: this.#firstLineIndent,
        highlightColor: this.#highlightColor,
        backgroundColor: this.#backgroundColor,
        foregroundColor: this.#foregroundColor,
        customCSS: this.#customCSS,
        readaloudDimOthers: this.#readaloudDimOthers,
        readaloudDimAmount: this.#readaloudDimAmount,
        readaloudHighlightMode: this.#readaloudHighlightMode,
        readaloudTextItalic: this.#readaloudTextItalic,
        readaloudTextBold: this.#readaloudTextBold,
      }),
    ])

    const flow = this.#scrollingMode ? "scrolled" : "paginated"
    this.#view.renderer.setAttribute("flow", flow)
    this.#view.renderer.toggleAttribute(
      "animated",
      !this.#disableReaderAnimations,
    )
    debugLog("FoliateManager", `Set flow to ${flow}`)

    const columnCount =
      this.#singleColumnMode || this.#scrollingMode ? "1" : "2"
    this.#view.renderer.setAttribute("max-column-count", columnCount)
    debugLog("FoliateManager", `Set max-column-count to ${columnCount}`)

    const marginTopPx = Math.round((this.#marginTop / 100) * 800)
    const marginBottomPx = Math.round((this.#marginBottom / 100) * 800)
    this.#view.renderer.setAttribute("margin", `${marginTopPx}px`)
    this.#view.renderer.setAttribute("margin-bottom", `${marginBottomPx}px`)
    debugLog(
      "FoliateManager",
      `Set margin to ${marginTopPx}px / ${marginBottomPx}px`,
    )

    this.#view.renderer.setAttribute("gap", "0%")
    this.#updateMaxInlineSize()

    if (!this.#resizeHandler) {
      this.#resizeHandler = () => this.#updateMaxInlineSize()
      window.addEventListener("resize", this.#resizeHandler)
    }

    this.#view.renderer.render?.()
  }

  #updateMaxInlineSize() {
    if (!this.#view?.renderer) return

    if (this.#singleColumnMode || this.#scrollingMode) {
      this.#view.renderer.setAttribute(
        "max-inline-size",
        `${window.innerWidth}px`,
      )
    } else {
      this.#view.renderer.setAttribute(
        "max-inline-size",
        `${Math.floor(window.innerWidth / 2)}px`,
      )
    }
    requestAnimationFrame(() => this.#imageFilter.refresh())
  }

  #extractAnchorFromCFI(cfi) {
    if (!cfi) return null

    const matches = [...cfi.matchAll(/\[([^\]]+)\]/g)]

    for (let i = matches.length - 1; i >= 0; i--) {
      const id = matches[i][1]
      if (!id.match(/^\d+$/) && !id.includes(";") && !id.includes(",")) {
        debugLog("FoliateManager", `Extracted anchor from CFI: ${id}`)
        return id
      }
    }

    return null
  }

  #handleDoubleClick(event, sectionIndex, doc) {
    const now = Date.now()
    if (now - this.#lastDoubleClickAt < 400) return
    this.#lastDoubleClickAt = now

    debugLog(
      "FoliateManager",
      `Double-click detected in section ${sectionIndex}`,
    )

    const selection = doc.getSelection?.()
    let range =
      selection && selection.rangeCount > 0 && !selection.isCollapsed
        ? selection.getRangeAt(0)
        : null
    if (!range && typeof doc.caretRangeFromPoint === "function") {
      range = doc.caretRangeFromPoint(event.clientX, event.clientY)
    }
    if (!range) {
      console.warn("[FM2] No range from double-click")
      return
    }

    let cfi = null
    if (typeof this.#view.getCFI === "function") {
      try {
        cfi = this.#view.getCFI(sectionIndex, range)
        debugLog("FoliateManager", `Got CFI from double-click: ${cfi}`)
      } catch (error) {
        console.warn("[FM2] Failed to get CFI from double-click:", error)
        return
      }
    }

    if (!cfi) {
      console.warn("[FM2] Could not determine CFI from double-click")
      return
    }

    const anchor = this.#extractAnchorFromCFI(cfi)
    if (!anchor) {
      console.warn("[FM2] Could not extract anchor from CFI:", cfi)
      return
    }

    debugLog(
      "FoliateManager",
      `Sending seek event: section=${sectionIndex}, anchor=${anchor}`,
    )
    this.#reportSeekEvent(sectionIndex, anchor)

    selection?.removeAllRanges()
  }

  #reportSeekEvent(sectionIndex, anchor) {
    debugLog(
      "FoliateManager",
      `Reporting seek event to Swift: section=${sectionIndex}, anchor=${anchor}`,
    )

    window.webkit?.messageHandlers?.mediaOverlaySeek?.postMessage({
      documentID: this.#bridge.documentID,
      sectionIndex: sectionIndex,
      anchor: anchor,
    })
  }

  #measureElements() {
    const range = this.#lastRelocateRange
    const doc = range?.startContainer?.ownerDocument
    const renderer = this.#view?.renderer
    if (!doc || !renderer) return null
    return Array.from(doc.querySelectorAll("[id]"), (el) => [
      el.id,
      this.#getElementPageInfo(el, doc, renderer),
    ])
  }

  getFullyVisibleElementIds() {
    return (
      this.#measureElements()
        ?.filter(
          ([, geometry]) =>
            geometry?.visibleArea > 0 &&
            geometry.visibleArea >= geometry.totalArea,
        )
        .map(([id]) => id) ?? []
    )
  }

  getFirstVisiblePosition() {
    const ids = this.getFullyVisibleElementIds()
    if (!ids.length) {
      debugLog("FoliateManager", "getFirstVisiblePosition: No visible elements")
      return null
    }

    const firstId = ids[0]
    const range = this.#lastRelocateRange
    const doc =
      range?.startContainer?.ownerDocument ||
      range?.commonAncestorContainer?.ownerDocument
    if (!doc) return null

    const el = doc.getElementById(firstId)
    if (!el) return null

    const contents = this.#view?.renderer?.getContents?.() || []
    const content = contents.find((c) => c.doc === doc)
    const sectionIndex = content?.index ?? 0
    const href = this.#view?.book?.sections?.[sectionIndex]?.id || ""
    const title =
      this.#view?.book?.toc?.find((t) => t.href?.startsWith(href))?.label ||
      null

    const elRange = doc.createRange()
    elRange.selectNodeContents(el)
    const cfi = this.#view?.getCFI?.(sectionIndex, elRange) || null
    const text = el.textContent?.trim()?.substring(0, 150) || firstId

    debugLog(
      "FoliateManager",
      `getFirstVisiblePosition: id=${firstId}, section=${sectionIndex}`,
    )

    return { sectionIndex, cfi, text, href, title, elementId: firstId }
  }

  // MARK: - Highlight methods (Swift controls audio directly)

  #getReadaloudOverlayer(sectionIndex, doc) {
    const existingOverlayer = this.#readaloudOverlayers.get(sectionIndex)
    if (existingOverlayer && doc.contains(existingOverlayer.element)) {
      return existingOverlayer
    }

    const overlayer = new Overlayer()
    // Attached after body, not inside it: foliate's expand() measures
    // selectNodeContents(body), and a width:100% overlay inside body pins
    // that measurement to the expanded iframe width, growing a phantom
    // page per expand on fractional-dpr devices. Zero-sizing instead is
    // not an option: SVG disables rendering at width or height 0.
    overlayer.element.style.overflow = "visible"
    doc.documentElement.appendChild(overlayer.element)
    this.#readaloudOverlayers.set(sectionIndex, overlayer)
    return overlayer
  }

  // Ranges give one rect per inline fragment; overlapping fragments at
  // slightly different bottoms stack per-fragment squiggles into a mess.
  #mergeLineRects(rects, avgHeight, writingMode) {
    if (writingMode === "vertical-rl" || writingMode === "vertical-lr") {
      return rects
    }
    const tolerance = avgHeight / 2
    const lines = []
    for (const rect of [...rects].sort((a, b) => a.bottom - b.bottom)) {
      const line = lines.find(
        (l) => Math.abs(l.bottom - rect.bottom) < tolerance,
      )
      if (line) {
        line.left = Math.min(line.left, rect.left)
        line.right = Math.max(line.right, rect.right)
        line.top = Math.min(line.top, rect.top)
        line.bottom = Math.max(line.bottom, rect.bottom)
      } else {
        lines.push({
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
        })
      }
    }
    return lines.map((l) => ({
      ...l,
      width: l.right - l.left,
      height: l.bottom - l.top,
    }))
  }

  #drawReadaloudHighlight(rects, options = {}) {
    const {
      color,
      thickness = 1,
      underline = false,
      underlineStyle = "solid",
      writingMode,
    } = options
    const scale = Number.isFinite(thickness) && thickness > 0 ? thickness : 1
    const rectList = Array.from(rects).filter(
      (rect) => rect.width > 0 && rect.height > 0,
    )
    if (!rectList.length) {
      return Overlayer.highlight([], { color })
    }

    if (underline) {
      const avgHeight =
        rectList.reduce((sum, rect) => sum + rect.height, 0) / rectList.length
      const lineRects = this.#mergeLineRects(rectList, avgHeight, writingMode)
      if (underlineStyle === "squiggle") {
        const width = Math.max(1, avgHeight * 0.05)
        return Overlayer.squiggly(lineRects, { color, width, writingMode })
      }
      if (underlineStyle === "double") {
        // The lower line hugs the line-box bottom; the box abuts the next
        // line's, so the pair must stack upward into the descender strip.
        const width = Math.max(1, avgHeight * 0.06)
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g")
        const upper = lineRects.map((rect) => ({
          ...rect,
          bottom: rect.bottom - width * 2,
          right: rect.right - width * 2,
        }))
        g.append(
          Overlayer.underline(upper, { color, width, writingMode }),
          Overlayer.underline(lineRects, { color, width, writingMode }),
        )
        return g
      }
      const width = Math.max(1, avgHeight * 0.08)
      return Overlayer.underline(lineRects, { color, width, writingMode })
    }

    const adjustedRects = rectList.map((rect) => {
      const extra = (scale - 1) * rect.height
      return {
        left: rect.left,
        top: rect.top - extra / 2,
        width: rect.width,
        height: Math.max(1, rect.height + extra),
      }
    })

    return Overlayer.highlight(adjustedRects, { color })
  }

  #renderReadaloudHighlight(sectionIndex, el, doc) {
    const range = doc.createRange()
    range.selectNodeContents(el)

    const overlayer = this.#getReadaloudOverlayer(sectionIndex, doc)
    const writingMode = doc.defaultView?.getComputedStyle(doc.body)?.writingMode

    const elementChanged = this.#lastSpanHighlightedElement !== el
    const colorChanged = this.#lastSpanHighlightedColor !== this.#highlightColor
    const isUnderline = this.#readaloudHighlightMode === "underline"

    if (this.#readaloudHighlightMode === "text") {
      overlayer.element.style.opacity = "0"
      overlayer.element.style.zIndex = "0"
      overlayer.add(
        "readaloud",
        range,
        (rects, options) => this.#drawReadaloudHighlight(rects, options),
        {
          color: this.#highlightColor,
          thickness: this.#highlightThickness,
          underline: false,
          writingMode,
        },
      )
      if (elementChanged || colorChanged) {
        this.#readaloudSpanHighlighter.remove("readaloud")
        this.#readaloudSpanHighlighter.add(
          "readaloud",
          range.cloneRange(),
          this.#highlightColor,
        )
        this.#lastSpanHighlightedElement = el
        this.#lastSpanHighlightedColor = this.#highlightColor
      }
    } else {
      if (this.#lastSpanHighlightedElement) {
        this.#readaloudSpanHighlighter.remove("readaloud")
        this.#lastSpanHighlightedElement = null
      }
      overlayer.element.style.opacity = "1"
      overlayer.element.style.zIndex = "0"
      overlayer.element.style.setProperty(
        "--overlayer-highlight-opacity",
        String(Math.max(0, 1 - this.#readaloudHighlightFade)),
      )
      overlayer.element.style.setProperty(
        "--overlayer-highlight-blend-mode",
        "normal",
      )
      overlayer.add(
        "readaloud",
        range,
        (rects, options) => this.#drawReadaloudHighlight(rects, options),
        {
          color: this.#highlightColor,
          thickness: this.#highlightThickness,
          underline: isUnderline,
          underlineStyle: this.#readaloudUnderlineStyle,
          writingMode,
        },
      )
    }
  }

  #clearReadaloudHighlight() {
    for (const overlayer of this.#readaloudOverlayers.values()) {
      overlayer.remove("readaloud")
    }
    this.#readaloudSpanHighlighter.remove("readaloud")
    this.#lastSpanHighlightedElement = null
    this.#highlightedSectionIndex = null
  }

  get #dimActive() {
    return this.#readaloudDimOthers && this.#playbackActive
  }

  setPlaybackActive(active) {
    if (this.#playbackActive === !!active) return
    this.#playbackActive = !!active
    const activeEl = this.#highlightedElement?.deref?.()
    const doc = activeEl?.ownerDocument
    if (doc?.documentElement) {
      doc.documentElement.classList.toggle(
        "storyteller-readaloud-active",
        this.#dimActive,
      )
    }
  }

  #refreshReadaloudHighlight() {
    const activeEl = this.#highlightedElement?.deref?.()
    if (!activeEl || this.#highlightedSectionIndex == null) return
    const doc = activeEl.ownerDocument
    if (!doc) return
    doc.documentElement.classList.toggle(
      "storyteller-readaloud-active",
      this.#dimActive,
    )
    this.#renderReadaloudHighlight(this.#highlightedSectionIndex, activeEl, doc)
  }

  // Native seeks can move the playhead without drawing a highlight or scrolling.
  setReflowAnchor(sectionIndex, textId) {
    const renderer = this.#view?.renderer
    if (!renderer || renderer.scrolled) return
    const doc = renderer
      .getContents?.()
      .find((content) => content.index === sectionIndex)?.doc
    const el = doc?.getElementById(textId)
    if (el && this.#getElementPageInfo(el, doc, renderer)?.visibleArea > 0)
      renderer.setReflowAnchor?.(el)
  }

  #deferHighlight(sectionIndex, textId) {
    this.clearHighlight()
    this.#pendingHighlight = { sectionIndex, textId }
  }

  highlightFragment(sectionIndex, textId, seekToLocation = false) {
    debugLog(
      "FoliateManager",
      `highlightFragment(sectionIndex: ${sectionIndex}, textId: ${textId}, seekToLocation: ${seekToLocation})`,
    )

    const prevHighlightEl = this.#highlightedElement?.deref?.()

    if (!this.#view?.book) {
      console.warn("[FM2] highlightFragment() called but book not loaded")
      return
    }

    if (
      sectionIndex < 0 ||
      sectionIndex >= (this.#view.book?.sections?.length ?? 0)
    ) {
      console.warn(
        "[FM2] highlightFragment: Invalid section index:",
        sectionIndex,
      )
      return
    }

    const renderer = this.#view?.renderer
    if (!renderer) {
      console.warn("[FM2] highlightFragment: No renderer available")
      return
    }

    // Following audio during a page snap would undo the user's turn.
    if (seekToLocation && renderer.pageTurnBlocksNavigation) {
      debugLog(
        "FoliateManager",
        "Ignoring follow-along navigation while a page turn owns navigation",
      )
      return
    }

    const contents = renderer.getContents?.()
    const sectionHref = this.#view.book?.sections?.[sectionIndex]?.id

    if (!contents || !contents.length) {
      debugLog(
        "FoliateManager",
        "No contents loaded, storing pending highlight and navigating",
      )
      this.#deferHighlight(sectionIndex, textId)
      if (seekToLocation && sectionHref)
        this.#view.goTo(`${sectionHref}#${textId}`)
      return
    }

    const content = contents.find((c) => c.index === sectionIndex)
    if (!content?.doc) {
      debugLog(
        "FoliateManager",
        `Section ${sectionIndex} not currently loaded, storing pending highlight and navigating`,
      )
      this.#deferHighlight(sectionIndex, textId)
      if (seekToLocation && sectionHref)
        this.#view.goTo(`${sectionHref}#${textId}`)
      return
    }

    const doc = content.doc
    const el = doc.getElementById(textId)
    if (!el) {
      debugLog(
        "FoliateManager",
        `Element ${textId} not found yet in section ${sectionIndex}, storing as pending`,
      )
      this.#deferHighlight(sectionIndex, textId)
      if (seekToLocation && sectionHref)
        this.#view.goTo(`${sectionHref}#${textId}`)
      return
    }

    if (seekToLocation && sectionHref) {
      const pageInfo = this.#getElementPageInfo(el, doc, renderer)
      const intersectsCurrentPage =
        !renderer.scrolled && pageInfo?.visibleArea > 0
      if (!intersectsCurrentPage) {
        debugLog(
          "FoliateManager",
          `seekToLocation enabled, navigating to ${sectionHref}#${textId}`,
        )
        this.#pendingHighlight = { sectionIndex, textId }
        this.#view.goTo(`${sectionHref}#${textId}`, {
          smooth: renderer.scrolled,
        })
        return
      }
      debugLog(
        "FoliateManager",
        `Element ${textId} already intersects the current page; skipping anchor navigation`,
      )
      renderer.setReflowAnchor?.(el)
    }

    this.#pendingHighlight = null

    const activeClass =
      this.#view?.book?.media?.activeClass || "epub-media-overlay-active"
    el.classList.add(activeClass)
    if (prevHighlightEl && prevHighlightEl !== el) {
      prevHighlightEl.classList.remove(activeClass)
    }
    this.#highlightedElement = new WeakRef(el)
    this.#highlightedSectionIndex = sectionIndex
    this.#renderReadaloudHighlight(sectionIndex, el, doc)

    const playbackActiveClass = this.#view?.book?.media?.playbackActiveClass
    if (playbackActiveClass) {
      doc.documentElement.classList.add(playbackActiveClass)
    }
    doc.documentElement.classList.toggle(
      "storyteller-readaloud-active",
      this.#dimActive,
    )

    this.#reportHighlightVisibility()
  }

  #reportHighlightVisibility() {
    const el = this.#highlightedElement?.deref?.()
    const renderer = this.#view?.renderer
    const doc = el?.ownerDocument
    const content = renderer
      ?.getContents?.()
      .find((content) => content.index === this.#highlightedSectionIndex)
    if (!el?.isConnected || content?.doc !== doc) return

    const splitInfo = this.#getElementSplitInfo(el, doc, renderer)
    const visibleRatio = splitInfo?.visibleRatio ?? 1.0
    const offScreenRatio = splitInfo?.offScreenRatio ?? 0.0

    debugLog(
      "FoliateManager",
      `Element visibility: visible=${visibleRatio}, offScreen=${offScreenRatio}`,
    )

    window.webkit?.messageHandlers?.ElementVisibility?.postMessage({
      textId: el.id,
      visibleRatio: visibleRatio,
      offScreenRatio: offScreenRatio,
    })
  }

  clearHighlight() {
    const el = this.#highlightedElement?.deref?.()
    if (el) {
      const activeClass =
        this.#view?.book?.media?.activeClass || "epub-media-overlay-active"
      el.classList.remove(activeClass)
      const doc = el.ownerDocument
      if (doc?.documentElement) {
        const playbackActiveClass = this.#view?.book?.media?.playbackActiveClass
        if (playbackActiveClass) {
          doc.documentElement.classList.remove(playbackActiveClass)
        }
        doc.documentElement.classList.remove("storyteller-readaloud-active")
      }
    }
    this.#highlightedElement = null
    this.#pendingHighlight = null
    this.#clearReadaloudHighlight()
  }

  // MARK: - Search methods

  async startSearch(query, options = {}) {
    debugLog("FoliateManager", `startSearch(query: "${query}")`)

    if (!this.#view) {
      console.warn("[FM2] startSearch() called but view not initialized")
      window.webkit?.messageHandlers?.SearchError?.postMessage({
        message: "View not initialized",
      })
      return
    }

    const searchOpts = {
      query,
      matchCase: options.matchCase ?? false,
      matchDiacritics: options.matchDiacritics ?? false,
      matchWholeWords: options.matchWholeWords ?? false,
    }

    try {
      for await (const result of this.#view.search(searchOpts)) {
        if (result === "done") {
          window.webkit?.messageHandlers?.SearchComplete?.postMessage({})
        } else if (result.progress !== undefined) {
          window.webkit?.messageHandlers?.SearchProgress?.postMessage({
            progress: result.progress,
          })
        } else if (result.subitems) {
          window.webkit?.messageHandlers?.SearchResults?.postMessage({
            sectionLabel: result.label || "",
            results: result.subitems.map((item) => ({
              cfi: item.cfi,
              pre: item.excerpt?.pre ?? "",
              match: item.excerpt?.match ?? "",
              post: item.excerpt?.post ?? "",
            })),
          })
        }
      }
    } catch (error) {
      console.error("[FM2] Search error:", error)
      window.webkit?.messageHandlers?.SearchError?.postMessage({
        message: error.message || "Search failed",
      })
    }
  }

  clearSearch() {
    debugLog("FoliateManager", "clearSearch()")
    if (!this.#view) {
      console.warn("[FM2] clearSearch() called but view not initialized")
      return
    }
    this.#view.clearSearch()
  }

  async goToCFI(cfi) {
    debugLog("FoliateManager", `goToCFI(cfi: "${cfi}")`)
    if (!this.#view) {
      console.warn("[FM2] goToCFI() called but view not initialized")
      return
    }
    await this.#view.goTo(cfi)
  }

  #isTargetVisible(anchor, doc, renderer) {
    if (!anchor.getClientRects().length) return false

    const rect = anchor.getBoundingClientRect()
    const frame = doc.defaultView.frameElement.getBoundingClientRect()
    const view = renderer.getBoundingClientRect()
    const overlaps = (pos, size, start, end) =>
      pos < end && (size ? pos + size > start : pos >= start)
    return (
      overlaps(frame.left + rect.left, rect.width, view.left, view.right) &&
      overlaps(frame.top + rect.top, rect.height, view.top, view.bottom)
    )
  }

  #getElementPageInfo(el, doc, renderer) {
    if (!el || !doc?.defaultView || !renderer) return null

    const range = el.startContainer ? el : doc.createRange()
    if (!el.startContainer) range.selectNodeContents(el)
    const contentRects = range.getClientRects()
    const rects = Array.from(
      contentRects.length ? contentRects : el.getClientRects(),
    ).filter((rect) => rect.width > 0 && rect.height > 0)
    if (!rects.length) return null

    const defaultView = doc.defaultView
    const frameElement = defaultView.frameElement
    const rendererRect = renderer.getBoundingClientRect?.()
    if (
      !frameElement ||
      !rendererRect ||
      !rendererRect.width ||
      !rendererRect.height
    )
      return null

    const frameRect = frameElement.getBoundingClientRect()
    const viewportRect = {
      left: Math.max(rendererRect.left, frameRect.left),
      right: Math.min(rendererRect.right, frameRect.right),
      top: Math.max(rendererRect.top, frameRect.top),
      bottom: Math.min(rendererRect.bottom, frameRect.bottom),
    }
    if (
      viewportRect.left >= viewportRect.right ||
      viewportRect.top >= viewportRect.bottom
    )
      return null

    const writingMode =
      defaultView.getComputedStyle(doc.body)?.writingMode ?? ""
    const horizontal = !writingMode.startsWith("vertical")

    const rtl = renderer.getAttribute?.("dir") === "rtl"

    let totalArea = 0
    let visibleArea = 0
    let leftHiddenArea = 0
    let rightHiddenArea = 0

    for (const rect of rects) {
      const area = rect.width * rect.height
      if (!area) continue
      totalArea += area

      const globalLeft = frameRect.left + rect.left
      const globalRight = frameRect.left + rect.right
      const globalTop = frameRect.top + rect.top
      const globalBottom = frameRect.top + rect.bottom

      const overlapLeft = Math.max(globalLeft, viewportRect.left)
      const overlapRight = Math.min(globalRight, viewportRect.right)
      const overlapTop = Math.max(globalTop, viewportRect.top)
      const overlapBottom = Math.min(globalBottom, viewportRect.bottom)
      const overlapWidth = Math.max(0, overlapRight - overlapLeft)
      const overlapHeight = Math.max(0, overlapBottom - overlapTop)

      if (overlapWidth > 0 && overlapHeight > 0) {
        visibleArea += overlapWidth * overlapHeight
      }

      const verticalOverlap = Math.max(
        0,
        Math.min(globalBottom, viewportRect.bottom) -
          Math.max(globalTop, viewportRect.top),
      )
      if (verticalOverlap <= 0) continue

      const leftHiddenWidth = Math.max(
        0,
        Math.min(rect.width, viewportRect.left - globalLeft),
      )
      const rightHiddenWidth = Math.max(
        0,
        Math.min(rect.width, globalRight - viewportRect.right),
      )

      leftHiddenArea += leftHiddenWidth * verticalOverlap
      rightHiddenArea += rightHiddenWidth * verticalOverlap
    }

    if (!totalArea) return null

    return {
      totalArea,
      visibleArea,
      forwardArea: horizontal ? (rtl ? leftHiddenArea : rightHiddenArea) : null,
      backwardArea: horizontal
        ? rtl
          ? rightHiddenArea
          : leftHiddenArea
        : null,
    }
  }

  #getElementSplitInfo(el, doc, renderer) {
    if (renderer?.scrolled) return null

    const pageInfo = this.#getElementPageInfo(el, doc, renderer)
    if (!pageInfo || pageInfo.forwardArea == null) return null
    if (pageInfo.visibleArea === 0) {
      // An entirely hidden sentence is not a fully visible, unsplit sentence.
      // Only its forward portion should request a forward page turn; a stale
      // highlight behind the viewport must not advance the reader again.
      return {
        visibleRatio: 0,
        offScreenRatio: pageInfo.forwardArea / pageInfo.totalArea,
      }
    }
    if (pageInfo.forwardArea === 0) return null

    // Ignore the part of an overlapping highlight which is behind the current page.
    // Only the visible and forward portions determine whether and when to turn forward.
    const remainingArea = pageInfo.visibleArea + pageInfo.forwardArea
    const visibleRatio = pageInfo.visibleArea / remainingArea
    const forwardRatio = pageInfo.forwardArea / remainingArea

    if (visibleRatio >= 0.98) return null
    if (forwardRatio < 0.1) return null

    return {
      visibleRatio,
      offScreenRatio: forwardRatio,
    }
  }

  // MARK: - User highlight rendering (delegated to BookmarkManager)

  renderHighlights(jsonString) {
    this.#bookmarkManager.renderHighlights(jsonString)
  }

  clearAllHighlights() {
    this.#bookmarkManager.clearAllHighlights()
  }

  removeHighlight(id) {
    this.#bookmarkManager.removeHighlight(id)
  }

  setHighlightPalette(jsonString) {
    this.#bookmarkManager.setSelectionPalette(jsonString)
  }

  setTranslateAvailable(value) {
    this.#bookmarkManager.setTranslateAvailable(value)
  }

  setDefaultHighlightColor(colorId) {
    this.#bookmarkManager.setDefaultColor(colorId)
  }
}

export default FoliateManager
