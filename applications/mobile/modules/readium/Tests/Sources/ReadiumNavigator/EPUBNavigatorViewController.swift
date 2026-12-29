// A behavioural stand-in for Readium 3.6.0's `EPUBNavigatorViewController`.
//
// Everything here models what `EPUBView` can observe from the real navigator:
// the `locationDidChange` delegate stream, `currentLocation`, the async spread
// load, and the JS bridge. Each modelled behaviour cites the upstream file:line
// it mirrors, so the fidelity can be checked against
// `ios/Pods/ReadiumNavigator/Sources/Navigator/`.
//
// The point of this stand-in is the *location reporting pipeline*, because that
// is where a stale progression reaches the app. It reproduces the pipeline stage
// by stage:
//
//   1. the web view reports a progression range, measured at call time and
//      delivered on a later animation frame (`VirtualWebPage`);
//   2. `progressionDidChange` caches it and re-arms a 0.3s timer
//      (`EPUBReflowableSpreadView.swift:325-350`), cancelling any pending one;
//   3. when the timer fires, `notifyPagesDidChange` only forwards if the cached
//      range actually changed (`:352-358`);
//   4. `spreadViewPagesDidChange` -> `updateCurrentLocation`
//      (`EPUBNavigatorViewController.swift:1247-1251`);
//   5. `updateCurrentLocation` is `execute(when: state == .idle, pollingInterval:
//      0.1)`, which defers while not idle and *ignores extra calls while it is
//      polling* (`:747-756`, `ReadiumShared/ControlFlow.swift:32-56`);
//   6. the reported locator is computed then, from `state.pendingLocator` if
//      there is one, otherwise from the spread's cached progression, falling back
//      to `0 ... 0` when the web view has not reported one yet (`:660-733`,
//      `EPUBReflowableSpreadView.swift:136-144`);
//   7. only an *identical* locator is suppressed, by `notifiedCurrentLocation`
//      (`:757-762`) -- so a provisional value followed by a correction is two
//      separate reports, and the app has no way to tell them apart.
//
// The state machine (`:163-226`) matters to all of this: `_reloadSpreads` emits
// `.load` and then a synchronous `.loaded`, which puts the state back to `.idle`
// while the page load is still in flight, so the reporting pipeline is live
// during the whole restore.
import Foundation
import ReadiumShared
import UIKit
import WebKit

public protocol EPUBNavigatorDelegate: AnyObject {
    func navigator(_ navigator: Navigator, locationDidChange locator: Locator)
    func navigator(_ navigator: Navigator, didJumpTo locator: Locator)
    func navigator(_ navigator: Navigator, presentError error: NavigatorError)
    func navigator(
        _ navigator: Navigator,
        shouldNavigateToNoteAt link: Link,
        content: String,
        referrer: String?,
    ) -> Bool
    func navigator(
        _ navigator: EPUBNavigatorViewController,
        setupUserScripts userContentController: WKUserContentController,
    )
    func navigator(_ navigator: EPUBNavigatorViewController, presentError error: NavigatorError)
    func navigator(_ navigator: any VisualNavigator, didTapAt point: CGPoint)
    func navigatorContentInset(_ navigator: VisualNavigator) -> UIEdgeInsets?
    func navigator(
        _ navigator: any SelectableNavigator,
        shouldShowMenuForSelection selection: Selection,
    ) -> Bool
}

// EPUBView only implements the subset it cares about; the rest are no-ops, as in
// the real delegate.
extension EPUBNavigatorDelegate {
    public func navigator(_ navigator: Navigator, didJumpTo locator: Locator) {}
    public func navigator(_ navigator: Navigator, presentError error: NavigatorError) {}
    public func navigator(
        _ navigator: Navigator,
        shouldNavigateToNoteAt link: Link,
        content: String,
        referrer: String?,
    ) -> Bool { true }
    public func navigator(
        _ navigator: EPUBNavigatorViewController,
        setupUserScripts userContentController: WKUserContentController,
    ) {}
    public func navigator(
        _ navigator: EPUBNavigatorViewController,
        presentError error: NavigatorError,
    ) {}
    public func navigator(_ navigator: any VisualNavigator, didTapAt point: CGPoint) {}
    public func navigatorContentInset(_ navigator: VisualNavigator) -> UIEdgeInsets? { nil }
    public func navigator(
        _ navigator: any SelectableNavigator,
        shouldShowMenuForSelection selection: Selection,
    ) -> Bool { true }
}

/// Mirror of `execute(when:pollingInterval:)`
/// (`ReadiumShared/Sources/Shared/Toolkit/ControlFlow.swift:32-56`): run the
/// block when the condition holds, otherwise retry every `pollingInterval`.
/// Calls made while it is already polling are dropped, so a burst of updates
/// collapses into a single evaluation.
@MainActor @preconcurrency
final class ConditionalExecutor {
    private let condition: () -> Bool
    private let pollingInterval: TimeInterval
    private let block: () async -> Void
    private var polling = false

    init(
        when condition: @escaping () -> Bool,
        pollingInterval: TimeInterval,
        block: @escaping () async -> Void,
    ) {
        self.condition = condition
        self.pollingInterval = pollingInterval
        self.block = block
    }

    func call() {
        guard !polling else {
            return
        }
        poll()
    }

    private func poll() {
        guard !condition() else {
            polling = false
            Task { await block() }
            return
        }
        polling = true
        Task { [weak self] in
            guard let self else {
                return
            }
            try? await Task.sleep(nanoseconds: UInt64(self.pollingInterval * 1_000_000_000))
            self.poll()
        }
    }
}

@MainActor @preconcurrency
public final class EPUBNavigatorViewController: UIViewController, Navigator, VisualNavigator,
    SelectableNavigator
{
    public struct Config {
        public var preferences: EPUBPreferences?
        public var defaults: EPUBDefaults?
        public var disablePageTurnsWhileScrolling: Bool
        public var decorationTemplates: [Decoration.Style: HTMLDecorationTemplate]
        public var fontFamilyDeclarations: [any HTMLFontFamilyDeclaration]

        public init(
            preferences: EPUBPreferences? = nil,
            defaults: EPUBDefaults? = nil,
            disablePageTurnsWhileScrolling: Bool = false,
            decorationTemplates: [Decoration.Style: HTMLDecorationTemplate] = [:],
            fontFamilyDeclarations: [any HTMLFontFamilyDeclaration] = [],
        ) {
            self.preferences = preferences
            self.defaults = defaults
            self.disablePageTurnsWhileScrolling = disablePageTurnsWhileScrolling
            self.decorationTemplates = decorationTemplates
            self.fontFamilyDeclarations = fontFamilyDeclarations
        }
    }

    /// Mirrors `EPUBNavigatorViewController.State` (:163-226) including its
    /// event table: `.load` is accepted from any state, everything except
    /// `.loaded` is ignored while loading, and a jump or page turn is rejected
    /// while one is already in flight.
    public enum State: Equatable {
        case initializing
        case loading(pendingLocator: Locator?)
        case idle
        case jumping(pendingLocator: Locator)
        case moving

        public var pendingLocator: Locator? {
            switch self {
                case .loading(pendingLocator: let locator):
                    return locator
                case .jumping(pendingLocator: let locator):
                    return locator
                default:
                    return nil
            }
        }

        enum Event: Equatable {
            case load(Locator?)
            case loaded
            case jump(Locator)
            case jumped
            case move
            case moved
        }

        /// `State.transition(_:)` (:188-226).
        func transition(_ event: Event) -> (state: State, accepted: Bool) {
            switch (self, event) {
                case (_, .load(let locator)):
                    return (.loading(pendingLocator: locator), true)
                case (.loading, .loaded):
                    return (.idle, true)
                case (.loading, _):
                    return (self, false)
                case (.idle, .jump(let locator)):
                    return (.jumping(pendingLocator: locator), true)
                case (.idle, .move):
                    return (.moving, true)
                case (.jumping, .jumped):
                    return (.idle, true)
                case (.jumping, .jump), (.jumping, .move):
                    return (self, false)
                case (.moving, .moved):
                    return (.idle, true)
                case (.moving, .jump), (.moving, .move):
                    return (self, false)
                default:
                    return (self, false)
            }
        }
    }

    public struct NavigatorCall: Equatable {
        public enum Kind: Equatable {
            case go
            case goForward
            case goBackward
            case submitPreferences
        }

        public var kind: Kind
        public var locator: Locator?
    }

    public weak var delegate: EPUBNavigatorDelegate?
    public private(set) var currentLocation: Locator?
    public private(set) var state: State = .initializing
    public let page = VirtualWebPage()
    public private(set) var calls: [NavigatorCall] = []
    /// Everything handed to `delegate.navigator(_:locationDidChange:)`, in order.
    /// A stale report followed by a correction shows up here as two entries --
    /// `notifiedCurrentLocation` (:757-762) only suppresses an identical one.
    public private(set) var reportedLocations: [Locator] = []
    public private(set) var diagnostics: [String] = []
    public private(set) var appliedDecorations: [String: [Decoration]] = [:]
    public private(set) var injectedUserScripts: [String] = []

    /// Set from `config.preferences` on `submitPreferences`, as `viewModel` does.
    public private(set) var isScrollMode = false

    /// Models `isActive` (:347-402), i.e. the `willResignActive`/`didBecomeActive`
    /// observers at :350-359, driven here by UIApplication notifications.
    public private(set) var isActive = true
    private var needsReloadSpreadsOnActive = false

    /// Whether the pagination view has laid out and handed over its current
    /// spread view. `computeCurrentLocationAndViewport` gives up without one
    /// (`EPUBNavigatorViewController.swift:672-674`), and so does
    /// `evaluateJavaScript` (:949-951) -- which is why `EPUBView`'s visibility
    /// probe can come back as "unknown".
    public private(set) var hasCurrentView = false
    /// How long after the document loads the collection view lays out. Long
    /// enough that the web view has normally reported at least once by then,
    /// which is what the simulator shows on a healthy restore.
    public var currentViewReadyDelay: TimeInterval = 0.25

    /// `EPUBReflowableSpreadView.pendingLocation` (:203-213): where the spread
    /// will be scrolled once the document is loaded.
    private var pendingLocation: Locator?

    /// `EPUBReflowableSpreadView.progression` (:320): the last range the web view
    /// reported. `nil` until the first `progressionChanged` message lands, which
    /// `progression(in:)` renders as `0 ... 0` (:136-144).
    private var reportedProgression: ClosedRange<Double>?
    /// `EPUBReflowableSpreadView.previousProgression` (:322).
    private var previousProgression: ClosedRange<Double>?
    /// `setNeedsNotifyPagesDidChange()` (:346-350) -- one pending notification,
    /// cancelled and re-scheduled by every new report.
    private var notifyPagesTask: Task<Void, Never>?

    /// "Last current location notified to the delegate. Used to avoid sending
    /// twice the same location." (:745)
    private var notifiedCurrentLocation: Locator?

    /// Fires when the document finishes loading, standing in for the
    /// `storytellerDocumentLoaded` message `EPUBView`'s user script posts.
    public var onDocumentLoaded: (() -> Void)?

    /// Stands in for the `readium.scrollToId` / `scrollToPosition` JS functions
    /// that `EPUBView` wraps to post `storytellerInitialLocatorReady`.
    public var onReadiumScrollToCalled: (() -> Void)?
    private var scriptEngine: WebScriptEngine?

    /// Delay before Readium scrolls to the pending location. Real value: 0.2s
    /// (`EPUBReflowableSpreadView.swift:154-161`).
    public var pendingLocationScrollDelay: TimeInterval = 0.2
    /// `setNeedsNotifyPagesDidChange` debounce. Real value: 0.3s
    /// (`EPUBReflowableSpreadView.swift:346-350`).
    public var pagesDidChangeDebounce: TimeInterval = 0.3
    /// `updateCurrentLocation`'s polling interval. Real value: 0.1s
    /// (`EPUBNavigatorViewController.swift:747-756`).
    public var updatePollingInterval: TimeInterval = 0.1

    /// `updateCurrentLocation` (:747-767): deferred until `.idle`, coalesced
    /// while polling, computing the locator only when it finally runs.
    private lazy var updateCurrentLocation = ConditionalExecutor(
        when: { [weak self] in self?.state == .idle },
        pollingInterval: updatePollingInterval,
    ) { [weak self] in
        guard let self else {
            return
        }
        self.currentLocation = self.computeCurrentLocation()
        guard
            let delegate = self.delegate,
            let location = self.currentLocation,
            location != self.notifiedCurrentLocation
        else {
            return
        }
        self.notifiedCurrentLocation = location
        self.reportedLocations.append(location)
        delegate.navigator(self, locationDidChange: location)
    }

    public init(
        publication: Publication,
        initialLocation: Locator?,
        config: Config = Config(),
        httpServer: Any? = nil,
    ) throws {
        self.isScrollMode = config.preferences?.scroll ?? false
        super.init()
        page.onSpreadLoaded = { [weak self] in self?.spreadDidLoad() }
        page.onProgressionChanged = { [weak self] range in self?.progressionDidChange(range) }
        // `initialize()` (:405) loads the spreads at the initial location.
        pendingLocation = initialLocation
    }

    // MARK: - Navigator

    public func go(to locator: Locator, options: NavigatorGoOptions) async -> Bool {
        calls.append(NavigatorCall(kind: .go, locator: locator))
        // `on(.jump(locator))` (:776) -- rejected unless idle, and rejected while
        // a jump is already in flight (:209-211).
        guard transition(.jump(locator)) else {
            diagnostics.append("go(to:) rejected in state \(state)")
            return false
        }
        if page.isSpreadLoaded {
            applyScroll(to: locator)
        } else {
            // `EPUBReflowableSpreadView.go(to location:)` defers until loaded
            // (:206-213).
            pendingLocation = locator
        }
        _ = transition(.jumped)
        delegate?.navigator(self, didJumpTo: locator)
        return true
    }

    public func goForward(options: NavigatorGoOptions = NavigatorGoOptions()) async -> Bool {
        calls.append(NavigatorCall(kind: .goForward, locator: nil))
        guard transition(.move) else {
            diagnostics.append("goForward() rejected in state \(state)")
            return false
        }
        _ = transition(.moved)
        return true
    }

    public func goBackward(options: NavigatorGoOptions = NavigatorGoOptions()) async -> Bool {
        calls.append(NavigatorCall(kind: .goBackward, locator: nil))
        guard transition(.move) else {
            diagnostics.append("goBackward() rejected in state \(state)")
            return false
        }
        _ = transition(.moved)
        return true
    }

    public func submitPreferences(_ preferences: EPUBPreferences) {
        calls.append(NavigatorCall(kind: .submitPreferences, locator: nil))
        isScrollMode = preferences.scroll ?? isScrollMode
    }

    public func currentSelection() async -> Selection? {
        nil
    }

    /// `EPUBNavigatorViewController.evaluateJavaScript(_:)` (:948) delegates
    /// to the current spread view, whose `evaluateScript` first awaits
    /// `spreadLoaded()` (`EPUBSpreadView.swift:159-160`).
    public func evaluateJavaScript(_ script: String) async -> Result<Any, Error> {
        await page.spreadLoaded()
        guard hasCurrentView, let scriptEngine else {
            return .failure(NavigatorError.spreadNotLoaded)
        }
        switch scriptEngine.evaluate(script) {
            case .unknown:
                return .success(NSNull())
            case .bool(let value):
                return .success(value)
            case .dictionary(let value):
                return .success(value)
            case .void:
                return .success(NSNull())
        }
    }

    /// `EPUBSpreadView.findFirstVisibleElementLocator` -> `readium.findFirstVisibleLocator`,
    /// which returns null unless a known fragment is *entirely* on screen.
    public func firstVisibleElementLocator() async -> Locator? {
        await page.spreadLoaded()
        guard hasCurrentView,
            let fragment = page.fragmentIds.first(where: { page.entirelyOnScreen.contains($0) })
        else {
            return nil
        }
        return Locator(
            href: AnyURL(string: "#"),
            mediaType: .xhtml,
            locations: Locator.Locations(
                fragments: [fragment],
                otherLocations: ["cssSelector": "#\(fragment)"],
            ),
            text: Locator.Text(),
        )
    }

    public func apply(decorations: [Decoration], in group: String) {
        appliedDecorations[group] = decorations
    }

    public func observeDecorationInteractions(
        inGroup group: String,
        _ callback: @escaping (OnDecorationActivatedEvent) -> Void,
    ) {}

    // MARK: - Reporting pipeline

    /// `EPUBReflowableSpreadView.progressionDidChange(_:)` (:325-344), called by
    /// the JS `progressionChanged` message -- which is dropped unless the
    /// document is loaded.
    private func progressionDidChange(_ range: ClosedRange<Double>) {
        guard page.isSpreadLoaded else {
            return
        }
        if previousProgression == nil {
            previousProgression = reportedProgression
        }
        reportedProgression = range
        setNeedsNotifyPagesDidChange()
    }

    /// `setNeedsNotifyPagesDidChange()` (:346-350): cancels the pending
    /// notification and re-arms the 0.3s timer.
    private func setNeedsNotifyPagesDidChange() {
        notifyPagesTask?.cancel()
        let delay = pagesDidChangeDebounce
        notifyPagesTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: UInt64(delay * 1_000_000_000))
            guard !Task.isCancelled else {
                return
            }
            self?.notifyPagesDidChange()
        }
    }

    /// `notifyPagesDidChange()` (:352-358): only forwards when the cached range
    /// differs from the one the previous notification was about.
    private func notifyPagesDidChange() {
        guard previousProgression != reportedProgression else {
            return
        }
        previousProgression = nil
        spreadViewPagesDidChange()
    }

    /// `EPUBNavigatorViewController.spreadViewPagesDidChange(_:)` (:1247-1251).
    private func spreadViewPagesDidChange() {
        updateCurrentLocation.call()
    }

    /// `computeCurrentLocationAndViewport()` (:660-733), the parts that reach
    /// `EPUBView`.
    private func computeCurrentLocation() -> Locator? {
        if case .initializing = state {
            return nil
        }
        // "Returns any pending locator to prevent returning invalid locations
        // while loading it." (:666-670) -- this reports the *requested* position,
        // which nothing has measured yet.
        if let pending = state.pendingLocator {
            return pending
        }
        // No spread view yet -> no location (:672-674).
        guard hasCurrentView else {
            return nil
        }
        // `progression(in:)` answers `0 ... 0` when the web view has not reported
        // one (`EPUBReflowableSpreadView.swift:136-144`).
        let progression = (reportedProgression ?? (0...0)).lowerBound
        return Locator(
            href: page.href ?? AnyURL(string: "chapter.xhtml"),
            mediaType: .xhtml,
            locations: Locator.Locations(progression: progression),
        )
    }

    // MARK: - Simulated Readium lifecycle

    /// `viewDidLoad` -> `initialize()` (:405) -> `reloadSpreads(force: true)`.
    public func simulateViewDidLoad(fragments: [String] = []) {
        reloadSpreads(force: true, fragments: fragments)
    }

    /// `UIApplication.didBecomeActiveNotification` -> `didBecomeActive()` (:390-402).
    public func simulateDidBecomeActive(fragments: [String] = []) {
        isActive = true
        if needsReloadSpreadsOnActive {
            needsReloadSpreadsOnActive = false
            reloadSpreads(force: true, fragments: fragments)
        }
    }

    /// `UIApplication.willResignActiveNotification` -> `willResignActive()` (:386-388).
    public func simulateWillResignActive() {
        isActive = false
    }

    /// `webViewWebContentProcessDidTerminate` -> `spreadViewDidTerminate` ->
    /// `reloadSpreads(force: true)` (`EPUBSpreadView.swift:544-546`,
    /// `EPUBNavigatorViewController.swift:1257-1259`). iOS does this to a
    /// suspended app's web content process under memory pressure, and the
    /// callback is delivered when the app is back in the foreground.
    public func simulateWebContentProcessTerminated(fragments: [String] = []) {
        reloadSpreads(force: true, fragments: fragments)
    }

    /// A pagination invalidation -- scroll-mode toggle, rotation, a
    /// preference change that affects layout -- which goes through
    /// `invalidatePaginationView()` -> `reloadSpreads(force: true)` (:552-558).
    public func simulateSpreadReload(fragments: [String] = []) {
        reloadSpreads(force: true, fragments: fragments)
    }

    /// The reader turned a page: the web view scrolled and the JS reporter fires;
    /// the location update arrives through the same
    /// report -> 0.3s debounce -> `spreadViewPagesDidChange` path as everything
    /// else.
    public func simulateUserPageTurn(to progression: Double, focusedFragment: String? = nil) {
        page.scroll(to: progression, focusedFragment: focusedFragment)
    }

    /// `reloadSpreads(force:)` (:570-588) and `_reloadSpreads(force:)` (:590-628).
    private func reloadSpreads(force: Bool, fragments: [String]) {
        guard state != .initializing || pendingLocation != nil else {
            diagnostics.append("reloadSpreads ignored while initializing")
            return
        }

        guard isActive else {
            // "If we reload the spreads while the app is in the background, the
            // web view will reset to progression 0 instead of the current one."
            // (:579-582)
            needsReloadSpreadsOnActive = true
            diagnostics.append("reloadSpreads deferred until the app is active")
            return
        }

        let locator = currentLocation ?? pendingLocation
        _ = transition(.load(locator))

        // A brand new spread view: `webView.load(_:)`, empty DOM, and `EPUBView`'s
        // user scripts registered for it (:1277-1291).
        let href = locator?.href ?? AnyURL(string: "chapter.xhtml")
        hasCurrentView = false
        page.beginLoading(href: href)
        let controller = WKUserContentController()
        delegate?.navigator(self, setupUserScripts: controller)
        injectedUserScripts = controller.userScripts.compactMap(\.source)
        pendingLocation = locator
        reportedProgression = nil
        previousProgression = nil

        // `_reloadSpreads` ends with a synchronous `on(.loaded)` (:628): the state
        // machine is `.idle` again while the document is still loading.
        _ = transition(.loaded)

        documentDidLoad(fragments: fragments)
    }

    /// The queued page load finishing: the JS `spreadLoaded` message, and the
    /// `paginationViewDidUpdateViews` notification that follows each incremental
    /// `loadPages()` (`Toolkit/PaginationView.swift:237-241`,
    /// `EPUBNavigatorViewController.swift:1294-1299`).
    private func documentDidLoad(fragments: [String]) {
        scriptEngine = WebScriptEngine(page: page)
        page.onDocumentLoaded = { [weak self] in self?.onDocumentLoaded?() }
        page.finishDocumentLoad(fragmentIds: fragments)

        // The collection view lays out on its own pass; when it does, the spread
        // view exists and each incremental `loadPages()` raises
        // `paginationViewDidUpdateViews` -> `updateCurrentLocation()`.
        let delay = currentViewReadyDelay
        Task { [weak self] in
            guard let self else {
                return
            }
            try? await Task.sleep(nanoseconds: UInt64(delay * 1_000_000_000))
            self.hasCurrentView = true
            self.updateCurrentLocation.call()
        }
    }

    /// `EPUBReflowableSpreadView.spreadDidLoad()` (:146-161): the 0.2s settle
    /// delay, then the scroll to the pending location.
    private func spreadDidLoad() {
        let delay = pendingLocationScrollDelay
        Task { [weak self] in
            guard let self else {
                return
            }
            try? await Task.sleep(nanoseconds: UInt64(delay * 1_000_000_000))
            guard let pending = self.pendingLocation else {
                return
            }
            self.pendingLocation = nil
            self.applyScroll(to: pending)
        }
    }

    /// `scroll(toTagID:)` / `scroll(toProgression:)`, i.e. the `readium.*` calls
    /// `EPUBView` wraps, followed by whatever the JS reporter decides to send.
    private func applyScroll(to locator: Locator) {
        page.scroll(
            to: locator.locations.progression ?? 0,
            focusedFragment: locator.locations.fragments.first,
        )
        onReadiumScrollToCalled?()
    }

    @discardableResult
    private func transition(_ event: State.Event) -> Bool {
        let result = state.transition(event)
        if !result.accepted {
            diagnostics.append("event \(event) rejected in state \(state)")
        }
        state = result.state
        return result.accepted
    }

    // MARK: - Test inspection

    /// The `storyteller.*` user script `EPUBView` injects, for asserting on the
    /// JavaScript side of the gate.
    public var injectedStorytellerScript: String? {
        injectedUserScripts.first { $0.contains("globalThis.storyteller") }
    }

    /// The last progression range the web view reported, `nil` meaning "nothing
    /// yet", which the navigator renders as 0.
    public var reportedProgressionForTesting: ClosedRange<Double>? {
        reportedProgression
    }
}
