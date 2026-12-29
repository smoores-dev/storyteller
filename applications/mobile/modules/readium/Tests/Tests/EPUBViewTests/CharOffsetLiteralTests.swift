// Regression for the reported crash:
//
//   "Opening a readaloud EPUB in iOS currently crashes the app. I don't see any
//    logs when this happens in the expo log viewer."
//
// There are no JS logs because the process aborts in native code before
// anything can be logged. Two crash reports pulled off the device
// (`Storyteller-2026-12-28-002552.ips`, `-002612.ips`, both SIGABRT) carry the
// same stack:
//
//   abort
//   objc_exception_throw
//   +[NSJSONSerialization dataWithJSONObject:options:error:]
//   EPUBView.javascriptJsonLiteral(_:)
//   EPUBView.propLocatorVisibility(_:currentLocator:navigator:)
//   EPUBView.emitCurrentLocator(suppressIfPropLocatorVisible:)
//   EPUBView.emitInitialCurrentLocatorIfReady()
//
// `propLocatorVisibility` asks the web view whether the saved char offset is on
// screen, and builds that call with `javascriptJsonLiteral(offset)` -- a bare
// `Double`. `JSONSerialization` only writes arrays and dictionaries at the top
// level; handed anything else it raises an *ObjC* `NSInvalidArgumentException`,
// which `try?` does not catch, so the `guard` that looks like it handles failure
// never runs and the process terminates.
//
//   JSONSerialization.isValidJSONObject(12.0)   // false
//   JSONSerialization.isValidJSONObject([12.0]) // true
//
// Readaloud hits it on open because a readaloud position carries a `charOffset`
// (plumbed through in `cdd63a2a3`), which is the first branch of
// `propLocatorVisibility`. The same helper is also handed a bare `Bool`, `Int`
// and `Double` by `isAtScrollBoundary`, `scrollCurrentResource`,
// `isScrollProgressionVisible`, `isPagedProgressionVisible` and `findOnPage`, so
// the fix belongs in the helper rather than at the readaloud call site.
//
// Before the fix this test does not fail -- it aborts the whole test run, which
// is exactly what the app does.
import Foundation
import ReadiumNavigator
import ReadiumShared
import Testing
import UIKit

@testable import Readium

@MainActor
@Suite(.serialized)
struct CharOffsetLiteralTests {
    private let fragments = (1...50).map { "p\($0)" }
    /// A readaloud position as the app stores one: the clip's fragment, the
    /// progression, and the char offset within the resource.
    private let savedCharOffset: Double = 1234

    private func readaloudLocator() -> Locator {
        Locator(
            href: AnyURL(string: EPUBViewHarness.chapter),
            locations: Locator.Locations(
                fragments: ["p22"],
                progression: 0.42,
                otherLocations: ["charOffset": savedCharOffset],
            ),
        )
    }

    /// Opening a readaloud book must reach the web view instead of aborting, and
    /// the offset must arrive as a JSON number -- a `null` here would make every
    /// char offset read as "not on screen" and silently defeat the check.
    @Test func readaloudCharOffsetIsSentToTheWebViewAsANumber() async throws {
        let harness = EPUBViewHarness(locator: readaloudLocator())
        let navigator = try await harness.mount(fragments: fragments)

        let asked = await harness.waitUntil {
            navigator.page.evaluatedScripts.contains { $0.contains("isCharOffsetOnPage") }
        }
        #expect(
            asked,
            "opening a readaloud book never asked the web view about the char offset, saw \(navigator.page.evaluatedScripts)",
        )

        let calls = navigator.page.evaluatedScripts.filter { $0.contains("isCharOffsetOnPage") }
        #expect(
            calls.allSatisfy { $0.contains("isCharOffsetOnPage(1234)") },
            "the char offset must be written as a JSON number, saw \(calls)",
        )
    }

    /// The helper's own contract, which is what makes the crash impossible rather
    /// than just unreachable from this one call site. Driven through the paged
    /// progression path, which hands it two bare `Double`s.
    @Test func bareScalarsSurviveTheJsonLiteralHelper() async throws {
        let harness = EPUBViewHarness(
            locator: Locator(
                href: AnyURL(string: EPUBViewHarness.chapter),
                locations: Locator.Locations(progression: 0.42),
            )
        )
        let navigator = try await harness.mount(fragments: fragments)
        await harness.settle()

        let scalarCalls = navigator.page.evaluatedScripts.filter {
            $0.contains("isPagedProgressionVisible(") || $0.contains("isScrollProgressionVisible(")
        }
        #expect(
            scalarCalls.allSatisfy { !$0.contains("(null") && !$0.contains(", null)") },
            "a bare Double must not degrade to null, saw \(scalarCalls)",
        )
    }
}
