// Test stand-ins for the rest of the Expo module (`BookService`,
// `AudiobookPlayerActor`, `OverlayPar`) so that `EPUBView.swift` can be compiled
// and driven without the publication, audio or database layers.
//
// These live in the same module as `EPUBView` — exactly as in the pod, where all
// of the module's sources are compiled into one `Readium` target.
import Foundation
import ReadiumNavigator
import ReadiumShared

public struct OverlayPar: Equatable {
    public let fragmentId: String
    public let relativeUrl: String

    public init(fragmentId: String, relativeUrl: String = "track-01.mp3") {
        self.fragmentId = fragmentId
        self.relativeUrl = relativeUrl
    }
}

public final class BookService: HTTPServerAssetRetriever {
    public static let shared = BookService()

    /// Publications the harness pretends are already opened.
    public var publications: [String: Publication] = [:]
    /// Fragments reported for the media overlays of a chapter.
    public var fragments: [String: [OverlayPar]] = [:]

    private init() {}

    public func reset() {
        publications = [:]
        fragments = [:]
    }

    func getPublication(for bookId: String) -> Publication? {
        publications[bookId]
    }

    func getFragments(for bookId: String, locator: Locator) -> [OverlayPar] {
        fragments["\(bookId)|\(locator.href.string)"] ?? fragments[bookId] ?? []
    }

    func getLocatorFor(bookId: String, href: String, fragment: String) async throws -> Locator? {
        Locator(
            href: AnyURL(string: href),
            locations: Locator.Locations(fragments: [fragment], progression: 0.5),
        )
    }

    var retriever: HTTPServerAssetRetriever { self }
}

public actor AudiobookPlayerActor {
    public static let shared = AudiobookPlayerActor()

    public private(set) static var scheduledFragments: [String] = []

    private init() {}

    func scheduleClipEvent(
        fragmentId: String,
        fragmentProgress: Double,
        handler: @escaping @Sendable () -> Void,
    ) {
        AudiobookPlayerActor.scheduledFragments.append(fragmentId)
    }

    public static func resetScheduledFragments() {
        scheduledFragments = []
    }
}
