// A model of the chapter currently rendered inside the navigator's `WKWebView`,
// including the JavaScript side of the progression pipeline.
//
// `EPUBView` talks to the web view only through
// `EPUBNavigatorViewController.evaluateJavaScript(_:)`, so the page model has to
// answer the handful of scripts it sends, and produce the two JS->native messages
// that drive location reporting: `spreadLoaded` and `progressionChanged`.
//
// The message production mirrors `readium-reflowable.js` (vendored at
// `ios/Pods/ReadiumNavigator/Sources/Navigator/EPUB/Assets/Static/scripts/readium-reflowable.js`),
// whose progression reporter is:
//
//     function w() {                       // reportProgression
//         let t = document.scrollingElement;
//         h = { first: scrollX / scrollWidth, last: (scrollX + innerWidth) / scrollWidth };
//         if (scrollWidth && scrollHeight && !b) {          // one report in flight
//             requestAnimationFrame(() => { post(h); b = false; });
//             b = true;
//         }
//     }
//
// Two properties matter for the stale-progression race, and both are modelled
// here: the report is measured at call time but *delivered on a later animation
// frame*, and the single-flight flag means a burst of layout changes produces one
// delivery, not one per change. The reporter is driven by a `ResizeObserver` on
// `document.body` that first cancels the previous animation frame, so a chapter
// that keeps re-laying out (web font landing, column count settling, the
// `readium-virtual-page` div being inserted) pushes the delivery later.
import Foundation
import ReadiumShared

/// Where the rendered chapter is in its own load lifecycle.
public enum PagePhase: Equatable {
    /// No spread view exists (navigator still initializing).
    case noSpreadView
    /// `webView.load(_:)` was called; no document, no DOM, no injected user script.
    case loading
    /// Document parsed and user scripts injected, but Readium has not scrolled to
    /// the pending location yet. `EPUBReflowableSpreadView.spreadDidLoad()` sleeps
    /// 0.2s before scrolling (`EPUBReflowableSpreadView.swift:146-161`), so this
    /// window is ~200ms wide on every single load.
    case loadedAtChapterStart
    /// Readium scrolled to the pending location.
    case restored
}

@MainActor @preconcurrency
public final class VirtualWebPage {
    public private(set) var phase: PagePhase = .noSpreadView
    public private(set) var href: AnyURL?

    /// `storyteller.fragmentIds` — the media overlay fragments `EPUBView` injects.
    public var fragmentIds: [String] = []
    /// Ids present in the DOM (`document.getElementById(id) != null`).
    public var inDom: Set<String> = []
    /// Ids whose element has at least one client rect, i.e. laid out.
    public var laidOut: Set<String> = []
    /// Ids whose *first* client rect intersects the viewport
    /// (`storyteller.isFirstClientRectOnScreen`).
    public var onScreen: Set<String> = []
    /// Ids whose *every* client rect is inside the viewport
    /// (`storyteller.isEntirelyOnScreen`, used by `readium.findFirstVisibleLocator`).
    public var entirelyOnScreen: Set<String> = []
    /// Where each fragment sits in the resource, so "what is on screen at
    /// progression p" can be answered.
    public var fragmentProgressions: [String: Double] = [:]

    /// `document.scrollingElement.scrollWidth` in paginated mode.
    public var documentWidth: Double = 12_000
    /// `screen.width`/`screen.height`, i.e. one page wide.
    public var pageWidth: Double = 400
    /// Scroll-mode geometry, for `isScrollProgressionVisible`.
    public var scrollTop: Double = 0
    public var scrollHeight: Double = 10_000
    public var viewportHeight: Double = 800

    /// Set by the harness when a stand-in had to give up waiting on the web view,
    /// which would make a "nothing was emitted" assertion meaningless.
    public var harnessDiagnostics: [String] = []
    /// Every script `EPUBView` handed to `evaluateJavaScript`, in order, so a test
    /// can assert on the source it generates and not only on the answer it gets
    /// back.
    public internal(set) var evaluatedScripts: [String] = []
    public private(set) var spreadLoadedTimedOut = false

    /// Answers `storyteller.getFragmentPageProportion` for the paged layout.
    public var fragmentOverflowingRight: Set<String> = []

    // MARK: - JS -> native messages

    /// The `storytellerDocumentLoaded` message that `EPUBView`'s user script posts
    /// at `.atDocumentEnd` -- i.e. once per document load, including a reload.
    public var onDocumentLoaded: (() -> Void)?
    /// The JS `spreadLoaded` message (`EPUBSpreadView.swift:296, 423`).
    public var onSpreadLoaded: (() -> Void)?
    /// The JS `progressionChanged` message
    /// (`EPUBReflowableSpreadView.swift:325-344, 365`). Delivered with the range
    /// `w()` measured, which is not necessarily where the page is by then.
    public var onProgressionChanged: ((ClosedRange<Double>) -> Void)?

    /// How long the animation frame takes to come back in this model. One frame
    /// is enough in a settled chapter; the layout churn described above is
    /// simulated by raising `progressionReportDelay`.
    public var frameDelay: TimeInterval = 0.016
    /// Extra delay before a queued report is delivered, standing in for the
    /// re-layout churn that cancels and re-queues the animation frame.
    public var progressionReportDelay: TimeInterval = 0
    /// Stop the queued report from being delivered -- the animation frame never
    /// comes back. A chapter that keeps re-laying out (web font landing, column
    /// count settling, the `readium-virtual-page` div being inserted, a `ResizeObserver`
    /// that cancels and re-queues the frame) can hold it up for longer than
    /// Readium's 0.3s debounce, which is the ordering the stale chapter-start
    /// report needs. `resumeReports()` delivers whatever was measured last.
    ///
    /// Timing is held rather than delayed because the harness, the view and this
    /// model all share the main actor, and sub-frame `Task.sleep`s there are not a
    /// dependable clock.
    public var holdReports = false

    /// Whether a report is already queued, mirroring the `b` flag in `w()`.
    private var reportInFlight = false
    /// The most recent measurement, i.e. the `h` variable in `w()`.
    private var queuedReport: ClosedRange<Double>?

    private var spreadLoadedWaiters: [() -> Void] = []
    public private(set) var isSpreadLoaded = false

    /// Where the document is scrolled, as a fraction of the paginated width.
    public private(set) var scrollProgression: Double = 0
    /// Every progression range posted to native, in delivery order.
    public private(set) var reports: [ClosedRange<Double>] = []

    public init() {}

    // MARK: - Lifecycle

    /// `EPUBSpreadView.init` -> `loadSpread()` -> `webView.load(_:)`.
    public func beginLoading(href: AnyURL) {
        phase = .loading
        self.href = href
        isSpreadLoaded = false
        inDom = []
        laidOut = []
        onScreen = []
        entirelyOnScreen = []
        fragmentOverflowingRight = []
        scrollProgression = 0
        reports = []
        reportInFlight = false
        queuedReport = nil
    }

    /// The JS `spreadLoaded` message: document parsed, user scripts injected,
    /// layout done, Readium not scrolled to the pending location yet. The page
    /// really is at the start, so that is what the reporter measures.
    public func finishDocumentLoad(fragmentIds: [String]) {
        phase = .loadedAtChapterStart
        isSpreadLoaded = true
        self.fragmentIds = fragmentIds
        inDom = Set(fragmentIds)
        laidOut = Set(fragmentIds)
        fragmentProgressions = Dictionary(
            uniqueKeysWithValues: fragmentIds.enumerated().map { index, id in
                (id, fragmentIds.count > 1 ? Double(index) / Double(fragmentIds.count - 1) : 0)
            }
        )
        show(progressingTo: 0)
        onDocumentLoaded?()
        reportProgression()
        onSpreadLoaded?()
        resumeSpreadLoadedWaiters()
    }

    /// Readium scrolled to the pending location (`readium.scrollToId` /
    /// `scrollToPosition`), or the reader turned the page.
    public func scroll(to progression: Double, focusedFragment: String?) {
        guard isSpreadLoaded else {
            // `scrollToId` on a document that is not there yet does nothing.
            return
        }
        phase = .restored
        scrollProgression = progression
        show(progressingTo: progression, focusedFragment: focusedFragment)
        reportProgression()
    }

    /// The `w()` function: measure now, deliver on a later frame, one at a time.
    public func reportProgression() {
        let first = scrollProgression
        let last = min(1, scrollProgression + (isSpreadLoaded ? pageFractionOfDocument : 0))
        queuedReport = first...max(first, last)
        guard !reportInFlight else {
            return
        }
        reportInFlight = true
        let delay = frameDelay
        Task { [weak self] in
            guard let self else {
                return
            }
            try? await Task.sleep(nanoseconds: UInt64(max(0.001, delay) * 1_000_000_000))
            self.deliverQueuedReport()
        }
    }

    /// Hands the most recent measurement to native. The real reporter re-reads its
    /// `h` variable when the animation frame finally fires, so what is delivered
    /// is whatever was measured last, not what was measured when the frame was
    /// requested.
    private func deliverQueuedReport() {
        guard !holdReports, let queued = queuedReport else {
            return
        }
        reportInFlight = false
        reports.append(queued)
        onProgressionChanged?(queued)
    }

    /// Releases a report held by `holdReports`.
    public func resumeReports() {
        deliverQueuedReport()
    }

    fileprivate var pageFractionOfDocument: Double {
        documentWidth > 0 ? 1 / (documentWidth / pageWidth) : 1
    }

    /// Which fragments the viewport covers at a given progression.
    private func show(progressingTo progression: Double, focusedFragment: String? = nil) {
        if let focusedFragment {
            onScreen = [focusedFragment]
            entirelyOnScreen = [focusedFragment]
            laidOut.insert(focusedFragment)
            inDom.insert(focusedFragment)
            scrollTop = progression * max(1, scrollHeight - viewportHeight)
            return
        }
        onScreen = visibleFragments(around: progression)
        entirelyOnScreen = firstEntirelyVisibleFragment(around: progression)
        scrollTop = progression * max(1, scrollHeight - viewportHeight)
    }

    /// Fragments whose content intersects the viewport at the given progression.
    func visibleFragments(around progression: Double, window: Double = 0.03) -> Set<String> {
        Set(fragmentProgressions.filter { abs($0.value - progression) <= window }.map(\.key))
    }

    /// The first fragment sitting at or after `progression`, which is what
    /// `readium.findFirstVisibleLocator` reports.
    func firstEntirelyVisibleFragment(around progression: Double) -> Set<String> {
        let sorted = fragmentIds
        guard
            let first = sorted.first(where: {
                (fragmentProgressions[$0] ?? 0) >= progression - 0.001
            })
                ?? sorted.last
        else {
            return []
        }
        return [first]
    }

    /// Mirrors `EPUBSpreadView.spreadLoaded()`, which every `evaluateScript`
    /// awaits (`EPUBSpreadView.swift:159-160`). Readium waits forever here; the
    /// harness gives up after 5s so a test that forgets to finish a document load
    /// fails instead of hanging.
    public func spreadLoaded() async {
        if isSpreadLoaded {
            return
        }
        await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
            let box = ResumeBox(continuation: continuation)
            spreadLoadedWaiters.append { box.resumeOnce() }
            Task { @MainActor [box, weak self] in
                try? await Task.sleep(nanoseconds: 5_000_000_000)
                box.timedOut = true
                self?.spreadLoadedTimedOut = true
                box.resumeOnce()
            }
        }
        if spreadLoadedTimedOut {
            harnessDiagnostics.append("evaluateJavaScript gave up waiting for the document to load")
        }
    }

    private func resumeSpreadLoadedWaiters() {
        let waiters = spreadLoadedWaiters
        spreadLoadedWaiters.removeAll()
        for waiter in waiters {
            waiter()
        }
    }
}

/// `resumeOnce` guard for the `spreadLoaded()` continuation, plus a flag the
/// harness can inspect when the safety timeout fired.
private final class ResumeBox: @unchecked Sendable {
    private let continuation: CheckedContinuation<Void, Never>
    private let lock = NSLock()
    private var resumed = false
    var timedOut = false

    init(continuation: CheckedContinuation<Void, Never>) {
        self.continuation = continuation
    }

    func resumeOnce() {
        lock.lock()
        defer { lock.unlock() }
        guard !resumed else {
            return
        }
        resumed = true
        continuation.resume()
    }
}

/// Evaluates the scripts `EPUBView.swift` sends into the web view.
@MainActor @preconcurrency
public struct WebScriptEngine {
    public enum Outcome {
        /// JS `null` — the web view cannot answer. `EPUBView` maps this to `nil`.
        case unknown
        case bool(Bool)
        case dictionary([String: Any])
        case void
    }

    public let page: VirtualWebPage

    public init(page: VirtualWebPage) {
        self.page = page
    }

    public func evaluate(_ script: String) -> Outcome {
        page.evaluatedScripts.append(script)

        if script.contains("document.body.style.setProperty") {
            return .void
        }

        if script.contains("storyteller.fragmentIds =") {
            // EPUBView re-injects the fragment ids when the resource changes.
            if let ids = decodeStringArray(after: "storyteller.fragmentIds =", in: script) {
                page.fragmentIds = ids
                page.inDom.formUnion(ids)
                page.laidOut.formUnion(ids)
            }
            return .void
        }

        if script.contains("storyteller.measureProgression()") {
            return measureProgression()
        }

        if script.contains("storyteller.isFirstClientRectOnScreen(element)") {
            return fragmentVisibility(script: script)
        }

        if script.contains("storyteller.scrollElementIntoView(element)") {
            return scrollFragmentIntoView(script: script)
        }

        if script.contains("snapOffset("), script.contains("currentPageStart") {
            return .bool(pagedProgressionVisible(script: script))
        }

        if script.contains("visibleTopProgression") {
            return .bool(scrollProgressionVisible(script: script))
        }

        if script.contains("storyteller.getFragmentPageProportion(") {
            return fragmentPageProportion(script: script)
        }

        return .unknown
    }

    // MARK: - Individual scripts

    /// `measureProgression(in:)` in EPUBView.swift. Same formula as Readium's own
    /// reporter: `scrollX / scrollWidth` for a paged spread, `scrollY / scrollHeight`
    /// in scroll mode, with one page as a fraction of the document.
    private func measureProgression() -> Outcome {
        guard page.phase != .noSpreadView, page.phase != .loading else {
            // No document: `globalThis.storyteller` does not exist yet -> null.
            return .unknown
        }
        return .dictionary([
            "progression": page.scrollProgression,
            "page": page.pageFractionOfDocument,
        ])
    }

    /// `propLocatorVisibility(_:)` in EPUBView.swift:
    ///
    ///   if (!globalThis.storyteller || !storyteller.isFirstClientRectOnScreen) return null;
    ///   const element = document.getElementById("<fragment>");
    ///   if (!element || !element.getClientRects()[0]) return null;
    ///   return storyteller.isFirstClientRectOnScreen(element);
    private func fragmentVisibility(script: String) -> Outcome {
        guard page.phase != .noSpreadView, page.phase != .loading else {
            // No document: `globalThis.storyteller` does not exist yet -> null.
            return .unknown
        }
        guard let fragment = decodeString(after: "document.getElementById(", in: script) else {
            return .unknown
        }
        guard page.inDom.contains(fragment), page.laidOut.contains(fragment) else {
            // `!element || !element.getClientRects()[0]` -> null.
            return .unknown
        }
        return .bool(page.onScreen.contains(fragment))
    }

    /// `scrollFragmentIntoView(locator:)` in EPUBView.swift.
    private func scrollFragmentIntoView(script: String) -> Outcome {
        guard let fragment = decodeString(after: "document.getElementById(", in: script),
            page.inDom.contains(fragment)
        else {
            return .bool(false)
        }
        page.onScreen = [fragment]
        page.entirelyOnScreen = [fragment]
        return .bool(true)
    }

    /// `isPagedProgressionVisible(currentLocator:progression:)` in EPUBView.swift.
    ///
    /// Repeats the injected JS verbatim, including its `snapOffset` quirk, using
    /// the two progressions the Swift side interpolated into the script:
    ///
    ///   const currentPageStart = snapOffset(documentWidth * <navigatorProgression>);
    ///   const currentPageEnd = currentPageStart + maxScreenX;
    ///   return <propProgression> * documentWidth >= currentPageStart &&
    ///       <propProgression> * documentWidth < currentPageEnd;
    private func pagedProgressionVisible(script: String) -> Bool {
        let navigatorProgression = number(after: "snapOffset(documentWidth *", in: script) ?? 0
        let propProgression =
            lastNumber(before: "documentWidth >= currentPageStart", in: script) ?? 0
        let maxScreenX = page.pageWidth
        let documentWidth = page.documentWidth
        func snapOffset(_ offset: Double) -> Double {
            let value = offset + 1
            return value - (value.truncatingRemainder(dividingBy: maxScreenX))
        }

        let currentPageStart = snapOffset(documentWidth * navigatorProgression)
        let currentPageEnd = currentPageStart + maxScreenX
        return propProgression * documentWidth >= currentPageStart
            && propProgression * documentWidth < currentPageEnd
    }

    /// `isScrollProgressionVisible(progression:)` in EPUBView.swift.
    private func scrollProgressionVisible(script: String) -> Bool {
        let progression = lastNumber(before: ">= visibleTopProgression", in: script) ?? 0
        let visibleTop = page.scrollHeight > 0 ? page.scrollTop / page.scrollHeight : 0
        let visibleBottom =
            page.scrollHeight > 0
            ? (page.scrollTop + page.viewportHeight) / page.scrollHeight
            : 1
        return progression >= visibleTop && progression <= visibleBottom
    }

    /// `getFragmentPageProportion(fragmentId:)` in EPUBView.swift.
    private func fragmentPageProportion(script: String) -> Outcome {
        guard
            let fragment = decodeString(
                after: "storyteller.getFragmentPageProportion(",
                in: script,
            ),
            page.inDom.contains(fragment)
        else {
            return .unknown
        }
        let crossesPage = page.fragmentOverflowingRight.contains(fragment)
        return .dictionary([
            "crossesPage": crossesPage,
            "proportionOnCurrentPage": crossesPage ? 0.4 : 1.0,
        ])
    }

    // MARK: - Script parsing helpers

    private func decodeString(after marker: String, in script: String) -> String? {
        guard let range = script.range(of: marker) else {
            return nil
        }
        let tail = script[range.upperBound...]
        guard let start = tail.firstIndex(of: "\"") else {
            return nil
        }
        let afterQuote = tail[tail.index(after: start)...]
        guard let end = afterQuote.firstIndex(of: "\"") else {
            return nil
        }
        let literal = String(afterQuote[..<end])
        return
            (literal.replacingOccurrences(of: "\\\"", with: "\"").removingPercentEncoding
            ?? literal)
    }

    private func decodeStringArray(after marker: String, in script: String) -> [String]? {
        guard let range = script.range(of: marker) else {
            return nil
        }
        let tail = script[range.upperBound...]
        guard let start = tail.firstIndex(of: "["), let end = tail.firstIndex(of: "]") else {
            return nil
        }
        let body = tail[tail.index(after: start)..<end]
        return String(body).components(separatedBy: ",")
            .map { $0.trimmingCharacters(in: CharacterSet(charactersIn: " \"\n")) }
            .filter { !$0.isEmpty }
    }

    /// First numeric literal after `marker`, skipping any non-numeric text.
    private func number(after marker: String, in script: String) -> Double? {
        guard let range = script.range(of: marker) else {
            return nil
        }
        return scanNumber(in: script[range.upperBound...])
    }

    /// Last numeric literal before `marker`.
    private func lastNumber(before marker: String, in script: String) -> Double? {
        guard let range = script.range(of: marker) else {
            return nil
        }
        var last: Double?
        var run = ""
        for character in script[script.startIndex..<range.lowerBound] {
            if character.isNumber || character == "." || character == "e" || character == "E"
                || ((character == "-" || character == "+") && !run.isEmpty)
            {
                run.append(character)
                continue
            }
            if let value = Double(run) {
                last = value
            }
            run = ""
        }
        if let value = Double(run) {
            last = value
        }
        return last
    }

    private func scanNumber(in slice: Substring) -> Double? {
        var index = slice.startIndex
        while index < slice.endIndex {
            let character = slice[index]
            if character.isNumber
                || (character == "." && slice.index(after: index) < slice.endIndex
                    && slice[slice.index(after: index)].isNumber)
            {
                var end = index
                while end < slice.endIndex {
                    let next = slice[end]
                    if next.isNumber || next == "." || next == "e" || next == "E"
                        || ((next == "-" || next == "+") && end != index)
                    {
                        end = slice.index(after: end)
                        continue
                    }
                    break
                }
                return Double(slice[index..<end])
            }
            index = slice.index(after: index)
        }
        return nil
    }
}
