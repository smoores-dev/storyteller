// Test support: mounts `EPUBView` the way the Expo native view manager does and
// exposes the JS<->native traffic a test needs to drive and observe.
import Foundation
import ReadiumNavigator
import ReadiumShared
import Testing
import UIKit
import WebKit

@testable import Readium

/// Stands in for the `WKScriptMessage` WebKit hands to
/// `EPUBView.userContentController(_:didReceive:)` when the injected
/// `storyteller.*` JavaScript posts one. `WKScriptMessage` has no public
/// initializer, so this subclasses it and overrides the two properties the view
/// reads.
final class ScriptMessage: WKScriptMessage {
    private let messageName: String
    private let messageBody: Any

    init(name: String, body: Any = NSNull()) {
        self.messageName = name
        self.messageBody = body
        super.init()
    }

    override var name: String { messageName }
    override var body: Any { messageBody }
}

/// A locator as it comes back out of the `onLocatorChange` event payload, i.e.
/// exactly what the React side receives.
struct EmittedLocator: Equatable, CustomStringConvertible {
    let href: String
    let progression: Double?
    let fragments: [String]

    var description: String {
        "\(href)@\(progression.map { String(format: "%.2f", $0) } ?? "nil")"
            + (fragments.isEmpty ? "" : " fragments=\(fragments)")
    }

    var isChapterStart: Bool {
        progression == nil || progression == 0
    }
}

/// The view, the navigator and the web view model are all `@MainActor` in the
/// real thing, so the harness has to be too.
@MainActor
final class EPUBViewHarness {
    static let bookId = "book-1"
    static let chapter = "OEBPS/chapter_012.xhtml"

    let view = EPUBView()
    let chapters: [String: [String]]
    private(set) var deliverReadyOnScroll = true
    /// Whether the `storytellerDocumentLoaded` message `EPUBView`'s user script
    /// posts at `.atDocumentEnd` is delivered. On by one -- it only makes sense to
    /// suppress it when testing what happens if WebKit never runs the script.
    private(set) var deliverDocumentLoaded = true

    init(
        locator: Locator,
        isPlaying: Bool = false,
        scrollMode: Bool = false,
        chapters: [String: [String]] = [:],
    ) {
        self.chapters = chapters

        BookService.shared.reset()
        BookService.shared.publications[Self.bookId] = Publication()
        for (href, fragments) in chapters {
            BookService.shared.fragments["\(Self.bookId)|\(href)"] = fragments.map {
                OverlayPar(fragmentId: $0)
            }
        }

        view.pendingProps.bookId = Self.bookId
        view.pendingProps.locator = locator
        view.pendingProps.isPlaying = isPlaying
        view.pendingProps.scrollMode = scrollMode
    }

    var navigator: EPUBNavigatorViewController {
        get throws {
            try #require(
                view.navigator,
                "EPUBView did not create a navigator (is the publication registered?)",
            )
        }
    }

    // MARK: - Mounting

    /// `finalizeProps()` (the Expo `OnViewDidUpdateProps` hook), then the
    /// navigator's own `viewDidLoad` -> `initialize()` -> first spread load.
    ///
    /// `configurePage` runs against the web view model after the navigator exists
    /// but before the document load starts, so a test can set the model's knobs
    /// for the load itself.
    @discardableResult
    func mount(
        fragments: [String] = [],
        configurePage: (VirtualWebPage) -> Void = { _ in },
    ) async throws -> EPUBNavigatorViewController {
        view.finalizeProps()
        let navigator = try self.navigator
        // The injected `storyteller.notifyInitialLocatorReady` wraps
        // `readium.scrollToId`/`scrollToPosition` and posts
        // `storytellerInitialLocatorReady` when Readium scrolls.
        navigator.onReadiumScrollToCalled = { [weak self, weak view] in
            guard let self, let view, self.deliverReadyOnScroll else {
                return
            }
            view.userContentController(
                WKUserContentController(),
                didReceive: ScriptMessage(
                    name: "storytellerInitialLocatorReady"
                ),
            )
        }
        navigator.onDocumentLoaded = { [weak self, weak view] in
            guard let self, let view, self.deliverDocumentLoaded else {
                return
            }
            view.userContentController(
                WKUserContentController(),
                didReceive: ScriptMessage(
                    name: "storytellerDocumentLoaded"
                ),
            )
        }
        configurePage(navigator.page)
        navigator.simulateViewDidLoad(fragments: fragments)
        return navigator
    }

    /// Simulates the React side feeding a new `locator` prop back in, which is
    /// what happens after `onLocatorChange` reaches `Epub.tsx`: the action
    /// optimistically patches `book.position.locator` in the RTK Query cache and
    /// the view is re-rendered with it.
    func pushLocator(_ locator: Locator, isPlaying: Bool? = nil) {
        view.pendingProps.locator = locator
        if let isPlaying {
            view.pendingProps.isPlaying = isPlaying
        }
        view.finalizeProps()
    }

    // MARK: - Observation

    /// The locators that reached JavaScript, oldest first.
    var emitted: [EmittedLocator] {
        view.onLocatorChange.payloads.compactMap { payload in
            guard let href = payload["href"] as? String else {
                return nil
            }
            let locations = payload["locations"] as? [String: Any]
            return EmittedLocator(
                href: href,
                progression: locations?["progression"] as? Double,
                fragments: locations?["fragments"] as? [String] ?? [],
            )
        }
    }

    /// Non-empty when a stand-in had to give up waiting on the web view, which
    /// would make a "nothing was emitted" assertion meaningless.
    var diagnostics: [String] {
        view.navigator?.page.harnessDiagnostics ?? []
    }

    var goCalls: [Locator] {
        guard let navigator = view.navigator else {
            return []
        }
        return navigator.calls.filter { $0.kind == .go }.compactMap(\.locator)
    }

    /// Lets `EPUBView`'s `Task`-spawned work run: it awaits the JS bridge and
    /// Readium's own 0.2s/0.3s delays.
    func settle(_ nanoseconds: UInt64 = 600_000_000) async {
        try? await Task.sleep(nanoseconds: nanoseconds)
    }

    /// Waits until `condition` or a timeout, so assertions do not depend on how
    /// the scheduler behaves on the machine running the test.
    @discardableResult
    func waitUntil(
        _ nanoseconds: UInt64 = 5_000_000_000,
        _ condition: () -> Bool,
    ) async -> Bool {
        let deadline = Date().addingTimeInterval(Double(nanoseconds) / 1_000_000_000)
        while Date() < deadline {
            if condition() {
                return true
            }
            try? await Task.sleep(nanoseconds: 10_000_000)
        }
        return condition()
    }
}

// MARK: - Fixtures

extension Locator {
    /// Where the reader is when they background the app: partway through chapter
    /// 12. With a `fragment` this is a readaloud book whose position carries the
    /// current clip id; without one, a plain ebook.
    static func midChapter(progression: Double = 0.42, fragment: String? = nil) -> Locator {
        Locator(
            href: AnyURL(string: EPUBViewHarness.chapter),
            locations: Locator.Locations(
                fragments: fragment.map { [$0] } ?? [],
                progression: progression,
            ),
        )
    }

    /// The very start of that chapter, where the reader must not be left.
    static func chapterStart() -> Locator {
        Locator(
            href: AnyURL(string: EPUBViewHarness.chapter),
            locations: Locator.Locations(progression: 0),
        )
    }
}
