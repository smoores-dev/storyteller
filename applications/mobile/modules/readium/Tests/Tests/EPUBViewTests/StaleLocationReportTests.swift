// Reproduction for the reported bug:
//
//   "I'll be reading a chapter get about half way through and switch apps or tab
//    to something else and when I come back it brings me to the beginning of the
//    chapter."
//
// Switching apps (or switching tabs) unmounts the whole reader -- see the
// `isNotBackground` / `isFocused` gate in `app/(root)/read/[uuid].tsx` -- so
// "coming back" means a brand new `EPUBView` and `EPUBNavigatorViewController`
// that has to find the saved position again by loading the chapter and scrolling
// to it. A mid-session spread reload (pagination invalidation, or a web content
// process restarted while the app was suspended) restores the same way.
//
// During that restore the navigator can report a progression that is not where
// the reader is, because of how the location pipeline is built:
//
//   * the web view measures its progression at call time but delivers it on a
//     later animation frame, one at a time (`w()`/`b` in readium-reflowable.js),
//     and a `ResizeObserver` cancels and re-queues that frame on layout changes;
//   * `EPUBReflowableSpreadView` caches whatever arrived last and reads that cache
//     when its 0.3s debounce fires (`:325-358`), so if the report that follows the
//     restore scroll is late, the *previous* sample -- the start of the chapter --
//     is what gets reported;
//   * a spread with no report at all reads as `0 ... 0`
//     (`EPUBReflowableSpreadView.swift:136-144`), and `updateCurrentLocation`
//     computes at the moment it finally runs
//     (`EPUBNavigatorViewController.swift:747-767`);
//   * only an *identical* locator is suppressed, by `notifiedCurrentLocation`
//     (:757-762) -- so a provisional value and its correction are two separate
//     `locationDidChange` calls, and `EPUBView` cannot tell them apart.
//
// Observed on a simulator with the real navigator and web view: 1 restore in 12
// reported `progression=0` *after* the scroll had already happened, corrected
// 306 ms later. `../README.md` has the flow map and the probe that produced it.
//
// The tests below split accordingly: one asserts the navigator's side (so a fix
// in the view cannot quietly depend on Readium behaving perfectly), the rest
// assert what `EPUBView` must do about it.
import Foundation
import ReadiumNavigator
import ReadiumShared
import Testing
import UIKit
@preconcurrency import WebKit

@testable import Readium

/// WebKit and the view both have to be touched from the main thread.
///
/// `.serialized` because each test drives the shared `BookService` singleton the
/// way the pod's `EPUBView` reaches it.
@MainActor
@Suite(.serialized)
struct StaleLocationReportTests {
    /// Media overlay fragments of chapter 12, as a readaloud book would have them.
    private let fragments = (1...50).map { "p\($0)" }
    /// Where the reader was, and the fragment that was on screen there.
    private let savedProgression = 0.42
    private let savedFragment = "p22"

    // MARK: - Behaviour that must be preserved

    /// A page turn the reader actually performed has to reach JavaScript, or the
    /// reading position would never be saved. This drives the same
    /// report -> 0.3s debounce -> `updateCurrentLocation` pipeline as everything
    /// else, so a fix that swallows the wrong report has to keep this passing.
    @Test func userPageTurnReachesJavaScript() async throws {
        let harness = EPUBViewHarness(locator: .midChapter(progression: savedProgression))
        let navigator = try await harness.mount(fragments: fragments)
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()

        let before = harness.emitted.count
        navigator.simulateUserPageTurn(to: 0.55, focusedFragment: "p28")
        let reported = await harness.waitUntil { harness.emitted.count > before }

        #expect(
            reported,
            "a page turn the reader made must reach JavaScript, saw \(harness.emitted)",
        )
        #expect(
            harness.emitted.last?.progression == 0.55,
            "the reader's own page turn must be reported as it happened, saw \(harness.emitted)",
        )
    }

    // MARK: - The race, at the navigator

    /// A spread the web view has not reported on yet reads as progression 0:
    /// `progression(in:)` returns `default: 0 ... 0` when
    /// `spreadView.progression == nil` (`EPUBReflowableSpreadView.swift:136-144`),
    /// and `EPUBReflowableSpreadView.go(to locator:)` only posts a progression
    /// *range* (`:216-221`) -- the scroll's own measurement comes back separately,
    /// on the `ResizeObserver`'s next animation frame, through a reporter that
    /// handles one report at a time.
    ///
    /// So the navigator can hand the app `progression=0` for a chapter that is
    /// about to be -- or already is -- scrolled to the saved position, and then
    /// correct it. The correction is a second `locationDidChange`, not a
    /// cancellation: `notifiedCurrentLocation` (:757-762) only suppresses an
    /// *identical* locator. This is the shape the simulator probe recorded, `0` and
    /// then `0.7965` 306 ms later.
    @Test func spreadThatHasNotReportedYetIsReportedAsTheChapterStart() async throws {
        let harness = EPUBViewHarness(
            locator: .midChapter(progression: savedProgression, fragment: savedFragment)
        )
        let navigator = try await harness.mount(fragments: fragments)
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }

        // Hand over a brand new spread view before the web view has said anything.
        navigator.currentViewReadyDelay = 0
        navigator.simulateSpreadReload(fragments: fragments)

        let stale = await harness.waitUntil {
            navigator.reportedLocations.map(\.locations.progression).contains(0)
        }
        #expect(
            stale,
            "expected the unreported spread to read as the chapter start, saw \(reportedProgressions(navigator))",
        )
        // The web view has not been scrolled to the saved position yet either: the
        // pending-location scroll happens 0.2s after the document loads.
        #expect(navigator.page.scrollProgression == 0)

        let corrected = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        #expect(
            corrected,
            "the corrected progression never arrived, saw \(reportedProgressions(navigator))",
        )
    }

    // MARK: - Reproductions

    /// A stale chapter start must not be handed to JavaScript as though the reader
    /// had moved there. `Epub.tsx` dispatches whatever it receives, and the
    /// `updatePosition` mutation stores it in SQLite and in the `getBook` cache
    /// straight away -- that is the write that loses the position.
    ///
    /// Here the unmeasured progression comes from a spread reload: the new spread
    /// view has not heard from the web view yet, and `progression(in:)` answers
    /// `0 ... 0` for a spread with no report
    /// (`EPUBReflowableSpreadView.swift:136-144`).
    @Test func spreadReloadDoesNotReportTheChapterStart() async throws {
        let harness = EPUBViewHarness(
            locator: .midChapter(progression: savedProgression, fragment: savedFragment)
        )
        let navigator = try await harness.mount(fragments: fragments)
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()
        let beforeReload = harness.emitted.count

        // A pagination invalidation (`invalidatePaginationView()` ->
        // `reloadSpreads(force: true)`, EPUBNavigatorViewController.swift:552-558)
        // or a web content process restarted after the app was suspended. Make the
        // collection view hand over its current view before the web view has
        // reported, which is the ordering that yields the unmeasured 0.
        navigator.currentViewReadyDelay = 0
        navigator.simulateSpreadReload(fragments: fragments)
        _ = await harness.waitUntil { navigator.page.scrollProgression == savedProgression }
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()

        let diagnostics = harness.diagnostics
        #expect(diagnostics.isEmpty, "the harness could not answer every probe: \(diagnostics)")
        let afterReload = Array(harness.emitted.dropFirst(beforeReload))
        let echoes = afterReload.filter(\.isChapterStart)
        #expect(
            echoes.isEmpty,
            """
            EPUBView reported the start of the chapter to JavaScript while Readium was restoring \
            the saved position. Emitted after the reload: \(afterReload)
            """,
        )
    }

    /// The user-visible symptom, end to end: nothing that happens during a restore
    /// may leave the reader at the top of the chapter, and nothing may make
    /// `EPUBView` navigate them there. `Epub.tsx` dispatches whatever it receives
    /// and `updatePosition` patches `getBook` optimistically
    /// (store/localApi.ts:463-490), so the last reported locator comes back as the
    /// next `locator` prop -- and `PagedEPUBLayoutBehavior.shouldNavigateToLocator`
    /// used to turn any difference from `navigator.currentLocation` into `go(to:)`.
    @Test func staleChapterStartDoesNotMakeTheReaderJumpToTheBeginningOfTheChapter() async throws {
        let harness = EPUBViewHarness(
            locator: .midChapter(progression: savedProgression, fragment: savedFragment)
        )
        let navigator = try await harness.mount(fragments: fragments)
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()
        navigator.currentViewReadyDelay = 0
        navigator.simulateSpreadReload(fragments: fragments)
        _ = await harness.waitUntil { navigator.page.scrollProgression == savedProgression }
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()

        // Round trip whatever was reported, exactly as the optimistic cache patch
        // would, then check where the reader ends up.
        let stored =
            harness.emitted.last?.locatorValue(savedFragment: savedFragment)
            ?? .midChapter(progression: savedProgression, fragment: savedFragment)
        harness.pushLocator(stored)
        await harness.settle()

        let goCalls = harness.goCalls.map {
            "\($0.href.string)@\($0.locations.progression.map(String.init(describing:)) ?? "nil")"
        }
        let jumpedToStart = harness.goCalls.contains { ($0.locations.progression ?? 0) == 0 }
        #expect(
            !jumpedToStart,
            "A locator produced during the restore made EPUBView navigate to the beginning of the chapter. go() calls: \(goCalls)",
        )
        #expect(
            navigator.currentLocation?.locations.progression == savedProgression,
            "the reader should still be where they were, saw \(reportedProgressions(navigator))",
        )
    }

    /// `EPUBView` can recognise a saved *fragment* still being on screen and
    /// suppress a report, which is the only thing that catches some of these. A
    /// plain ebook has no fragment in the stored locator, and a spread that has not
    /// laid out yet answers "unknown"; both fall through
    /// `emitCurrentLocator`'s `guard let propLocatorVisibility, propLocatorVisibility`
    /// -- unknown is treated as "the prop locator is not on screen", so the report
    /// goes out.
    @Test func spreadReloadOfAPlainEbookDoesNotReportTheChapterStart() async throws {
        let harness = EPUBViewHarness(locator: .midChapter(progression: savedProgression))
        let navigator = try await harness.mount()
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()
        let before = harness.emitted.count

        navigator.currentViewReadyDelay = 0
        navigator.simulateSpreadReload()
        _ = await harness.waitUntil { navigator.page.scrollProgression == savedProgression }
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()

        let afterReload = Array(harness.emitted.dropFirst(before))
        let echoes = afterReload.filter(\.isChapterStart)
        #expect(
            echoes.isEmpty,
            "EPUBView failed open and reported the stale chapter start for a book with no media overlays: \(afterReload)",
        )
    }

    /// Why the paged layout's "are we already there?" check cannot just become
    /// `isSameLocatorPosition`: that helper's rule is "if either side has a
    /// fragment, the fragment decides" (EPUBView.swift:321-342), and
    /// `computeCurrentLocationAndViewport` never puts a media-overlay clip id in
    /// `navigator.currentLocation` -- it builds the locator from
    /// `publication.locate(link)` and sets only `progression`
    /// (`EPUBNavigatorViewController.swift:700-731`). A clip-tagged locator compared
    /// against it is therefore never "the same position", which is what `!=` already
    /// returns.
    @Test func navigatorLocationCarriesNoClipIdSoFragmentEqualityCannotGateNavigation() async throws
    {
        let harness = EPUBViewHarness(
            locator: .midChapter(progression: savedProgression, fragment: savedFragment),
            chapters: [EPUBViewHarness.chapter: fragments],
        )
        let navigator = try await harness.mount(fragments: fragments)
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()

        // A healthy restore suppresses the emission, so turn a page to get a reported
        // locator to look at.
        navigator.simulateUserPageTurn(to: 0.55, focusedFragment: "p28")
        _ = await harness.waitUntil { harness.emitted.last?.progression == 0.55 }
        await harness.settle()

        let emitted = try #require(harness.emitted.last, "nothing was emitted")
        #expect(
            !emitted.fragments.isEmpty,
            "expected EPUBView to merge a clip id into what it reports",
        )
        #expect(
            navigator.currentLocation?.locations.fragments.isEmpty ?? true,
            "the navigator's own locator gained a fragment; the comparison below would no longer be a no-op",
        )
    }

    // MARK: - The same jump, without an unmeasured progression

    /// The prop locator is allowed to lag behind the reader, and the paged layout
    /// navigates on any difference:
    /// `locator != view.navigator?.currentLocation` (EPUBView.swift:120-125), with
    /// no `isPlaying` gate and no check that the prop locator is one `EPUBView`
    /// emitted itself. So a confirmed position that is merely *stale* by the time it
    /// comes back jumps the reader backwards inside the chapter.
    ///
    /// The comparison is never equal for a readaloud book, so this trigger is
    /// effectively "any prop update": `computeCurrentLocationAndViewport` builds its
    /// locator from `publication.locate(link)` and only sets `progression`
    /// (`EPUBNavigatorViewController.swift:700-731`) -- it has no media-overlay clip
    /// id, which `emitCurrentLocator` merges into everything it reports. A harmless
    /// re-scroll to the same fragment is the normal outcome; a jump is what happens
    /// as soon as the prop is behind the reader.
    ///
    /// Real sources of that lag, none of which involve an unmeasured progression:
    /// `Epub.tsx` returns early from `onLocatorChange` while `isPlaying`
    /// (components/Epub.tsx:299-302), so the prop only advances from
    /// `playerClipChanged` (store/listeners/syncListeners.ts:253-279); a page turn
    /// landing between an emission and the `updatePosition` cache patch; and
    /// positions written by sync or by "return to previous position"
    /// (store/listeners/syncListeners.ts:47-84).
    ///
    /// This is why "never emit an unmeasured progression" is not the whole fix.
    @Test func locatorLaggingBehindTheReaderDoesNotJumpTheReaderBackwards() async throws {
        let harness = EPUBViewHarness(
            locator: .midChapter(progression: savedProgression, fragment: savedFragment)
        )
        let navigator = try await harness.mount(fragments: fragments)
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()

        // The reader turns a page. Nothing stale about that: the progression is
        // measured, and currentLocation follows it.
        navigator.simulateUserPageTurn(to: 0.55, focusedFragment: "p28")
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == 0.55
        }
        await harness.settle()

        // React now hands back the position it has, which is the one from before
        // the page turn: the prop is older than the reader.
        let beforePush = harness.goCalls.count
        harness.pushLocator(
            .midChapter(progression: savedProgression, fragment: savedFragment)
        )
        await harness.settle()

        let wentBackwards = harness.goCalls[beforePush...].contains {
            ($0.locations.progression ?? 1) < 0.55
        }
        #expect(
            !wentBackwards,
            """
            A prop locator that lagged behind the reader made EPUBView navigate backwards inside \
            the chapter. go() calls: \
            \(harness.goCalls.map { "\($0.locations.progression.map(String.init(describing:)) ?? "nil")" })
            """,
        )
    }

    /// The harder half of the same problem, and the limit of what `EPUBView` can do
    /// on its own: a locator written by someone else -- a position pulled by sync,
    /// the "return to previous position" control
    /// (components/toolbarItems/navigation/NavigationReturnControl.tsx:31-36), a clip
    /// locator from `playerClipChanged` (store/listeners/syncListeners.ts:253-279) --
    /// that is behind the reader. It looks exactly like a deliberate jump, and
    /// `EPUBView` has no signal that says it was not one. `locatorLaggingBehindTheReaderDoesNotJumpTheReaderBackwards`
    /// is green because a repeat of the previous prop is not an external update; this
    /// one is, so only an explicit app-side "the user asked to go here" signal
    /// (option 2) can tell the two apart.
    @Test func foreignLocatorBehindTheReaderDoesNotJumpTheReaderBackwards() async throws {
        let harness = EPUBViewHarness(
            locator: .midChapter(progression: savedProgression, fragment: savedFragment)
        )
        let navigator = try await harness.mount(fragments: fragments)
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()

        navigator.simulateUserPageTurn(to: 0.55, focusedFragment: "p28")
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == 0.55
        }
        await harness.settle()

        let beforePush = harness.goCalls.count
        harness.pushLocator(.midChapter(progression: 0.2, fragment: "p8"))
        await harness.settle()

        let wentBackwards = harness.goCalls[beforePush...].contains {
            ($0.locations.progression ?? 1) < 0.55
        }
        #expect(
            !wentBackwards,
            "A locator from outside the reader's own navigation jumped them back to 0.2: \(harness.goCalls[beforePush...])",
        )
    }

    /// Readium defers a reload requested while the app is inactive on purpose
    /// ("If we reload the spreads while the app is in the background, the web view
    /// will reset to progression 0 instead of the current one",
    /// `EPUBNavigatorViewController.swift:579-582`). Whatever it reports when that
    /// deferred reload finally runs must still not be the chapter start.
    @Test func reloadDeferredUntilForegroundDoesNotReportTheChapterStart() async throws {
        let harness = EPUBViewHarness(
            locator: .midChapter(progression: savedProgression, fragment: savedFragment)
        )
        let navigator = try await harness.mount(fragments: fragments)
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()
        let beforeReload = harness.emitted.count

        navigator.simulateWillResignActive()
        navigator.simulateWebContentProcessTerminated(fragments: fragments)
        await harness.settle()
        #expect(
            harness.emitted.count == beforeReload,
            "nothing should be reported while the app is in the background, saw \(Array(harness.emitted.dropFirst(beforeReload)))",
        )

        navigator.simulateDidBecomeActive(fragments: fragments)
        _ = await harness.waitUntil {
            navigator.currentLocation?.locations.progression == savedProgression
        }
        await harness.settle()

        let afterReload = Array(harness.emitted.dropFirst(beforeReload))
        let echoes = afterReload.filter(\.isChapterStart)
        #expect(
            echoes.isEmpty,
            "the reload flushed on becoming active echoed the chapter start: \(afterReload)",
        )
    }
}

func reportedProgressions(_ navigator: EPUBNavigatorViewController) -> [Double] {
    navigator.reportedLocations.map { $0.locations.progression ?? -1 }
}

extension EmittedLocator {
    /// Rebuilds the locator the way the native side parses the `locator` prop
    /// (`Locator(json:)` in `ReadiumModule.swift`): the fragments the app was told
    /// about come back with it, because `emitCurrentLocator` merged one in.
    func locatorValue(savedFragment: String) -> Locator {
        Locator(
            href: AnyURL(string: href),
            locations: Locator.Locations(
                fragments: isChapterStart ? [] : [savedFragment],
                progression: progression,
            ),
        )
    }
}
