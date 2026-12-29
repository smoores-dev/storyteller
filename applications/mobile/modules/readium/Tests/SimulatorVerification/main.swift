// Runtime probe for the "chapter start echo".
//
// Real `EPUBNavigatorViewController`, real `WKWebView`, real Readium 3.6.0 pods.
// Runs a scripted sequence of scenarios and prints every `locationDidChange`
// tagged with the scenario that was in effect, so we can see exactly which
// Readium operation reports the start of a chapter.
//
// For each event it also runs the JavaScript `EPUBView.isPagedProgressionVisible`
// sends, fed with the progression the navigator just reported, to show what
// `EPUBView`'s guard is told at that instant.
//
// Everything it prints goes to stdout prefixed with PROBE:.
import Foundation
import ReadiumAdapterGCDWebServer
import ReadiumNavigator
import ReadiumShared
import ReadiumStreamer
import UIKit
import WebKit

/// Where the reader is when they switch away, i.e. the saved `locator` prop.
let savedProgression = 0.42
/// Chapter to restore into.
let savedChapter = "chapter_002.xhtml"
/// Which shape the saved locator has -- the app's `emitCurrentLocator` merges a
/// media-overlay fragment into whatever the navigator reported, so a stored
/// locator usually carries both a fragment and a progression.
///   progression        progression only
///   fragment-real      fragment that exists in the chapter, plus progression
///   fragment-bogus     fragment that is not in the chapter, plus progression
///   fragment-only      fragment that is not in the chapter, no progression
let locatorMode = ProcessInfo.processInfo.environment["PROBE_LOCATOR"] ?? "progression"
/// Which generated book to open, and which fragment to treat as "exists in this
/// chapter". The long book is the interesting one: much more to lay out before
/// Readium's fixed 0.2s settle delay elapses.
let fixtureName = ProcessInfo.processInfo.environment["PROBE_FIXTURE"] ?? "Fixture"
let realFragment = ProcessInfo.processInfo.environment["PROBE_FRAGMENT"] ?? "p109"
let bogusFragment = "p99999"

func probe(_ message: String) {
    FileHandle.standardOutput.write("PROBE: \(message)\n".data(using: .utf8)!)
}

/// The check `EPUBView.isPagedProgressionVisible(currentLocator:progression:)`
/// runs, copied from modules/readium/ios/EPUBView.swift, with the two
/// progressions interpolated the way Swift does.
func epubViewVisibilityScript(navigatorProgression: Double, savedProgression: Double) -> String {
    """
    (function() {
        const maxScreenX = window.orientation === 0 || window.orientation == 180
                ? screen.width
                : screen.height;

        function snapOffset(offset) {
            const value = offset + 1;

            return value - (value % maxScreenX);
        }

        const documentWidth = document.scrollingElement.scrollWidth;
        const currentPageStart = snapOffset(documentWidth * \(navigatorProgression));
        const currentPageEnd = currentPageStart + maxScreenX;
        return \(savedProgression) * documentWidth >= currentPageStart &&
            \(savedProgression) * documentWidth < currentPageEnd;
    })();
    """
}

let geometryScript = """
    (function() {
        const scroller = document.scrollingElement || document.documentElement;
        const page = Math.max(1, scroller.scrollWidth - window.innerWidth);
        return JSON.stringify({
            scrollLeft: Math.round(scroller.scrollLeft),
            scrollWidth: Math.round(scroller.scrollWidth),
            scrolledFraction: Math.round((scroller.scrollLeft / page) * 1000) / 1000
        });
    })();
    """

/// Wraps `readium.scrollToId` (the same way `storyteller.notifyInitialLocatorReady`
/// does in EPUBView.swift) to record what the saved fragment looked like at the
/// instant Readium tried to scroll to it, and what its call returned. Readium's
/// own script may be injected after this one, so it retries until it wins.
let anchorTracer = """
    (function () {
        var record = function (line) {
            var key = "__probeAnchors";
            var list = [];
            try { list = JSON.parse(sessionStorage.getItem(key) || "[]"); } catch (e) { list = []; }
            list.push(line);
            try { sessionStorage.setItem(key, JSON.stringify(list.slice(-40))); } catch (e) {}
        };
        var wrap = function () {
            if (!window.readium || typeof readium.scrollToId !== "function") return false;
            if (readium.scrollToId.__probeWrapped) return true;
            var original = readium.scrollToId;
            var wrapped = function (id) {
                var element = document.getElementById(id);
                var rect = element ? element.getBoundingClientRect() : null;
                var scroller = document.scrollingElement || document.documentElement;
                record(JSON.stringify({
                    id: id,
                    exists: !!element,
                    rectX: rect ? Math.round(rect.x) : null,
                    rectY: rect ? Math.round(rect.y) : null,
                    rectWidth: rect ? Math.round(rect.width) : null,
                    clientRects: element ? element.getClientRects().length : 0,
                    docWidth: Math.round(scroller.scrollWidth),
                    innerWidth: window.innerWidth,
                    columnWidth: getComputedStyle(document.body).columnWidth,
                    fonts: document.fonts ? document.fonts.status : "n/a",
                    scrollLeftBefore: Math.round(scroller.scrollLeft),
                    page: Math.round(performance.now())
                }));
                var result = original.apply(this, arguments);
                record("scrollToId(" + id + ") returned " + result +
                    " scrollLeftAfter=" + Math.round((document.scrollingElement || \
    document.documentElement).scrollLeft));
                return result;
            };
            wrapped.__probeWrapped = true;
            readium.scrollToId = wrapped;
            return true;
        };
        if (!wrap()) {
            var tries = 0;
            var handle = setInterval(function () {
                if (wrap() || ++tries > 400) clearInterval(handle);
            }, 5);
        }
    })();
    """

@MainActor
@objc(ProbeAppDelegate)
final class AppDelegate: NSObject, UIApplicationDelegate, EPUBNavigatorDelegate {
    var window: UIWindow?
    var navigator: EPUBNavigatorViewController?
    var retriever: AssetRetriever?
    var publication: Publication?
    var saved: Locator?
    var start = Date()
    var scenario = "S1 mount-and-restore"
    var seen: [String] = []

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?,
    ) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        let root = UIViewController()
        root.view.backgroundColor = .white
        window.rootViewController = root
        window.makeKeyAndVisible()
        self.window = window

        Task { [weak self] in
            await self?.runScenarios(in: root)
        }
        return true
    }

    private func elapsed() -> Int {
        Int(Date().timeIntervalSince(start) * 1000)
    }

    private func settle(_ seconds: TimeInterval, _ note: String) async {
        probe("  (settling \(seconds)s: \(note))")
        try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
    }

    private func runScenarios(in root: UIViewController) async {
        do {
            try await openAndRestore(in: root)
        } catch {
            probe("FATAL: \(error)")
            exit(1)
        }

        await settle(5, "initial restore of the saved position")
        finish()
    }

    private func openAndRestore(in root: UIViewController) async throws {
        guard let directory = Bundle.main.url(forResource: fixtureName, withExtension: nil) else {
            probe("FATAL: \(fixtureName) folder is missing from the app bundle")
            exit(2)
        }
        probe("fixture \(directory.path)")

        let container = try await DirectoryContainer(directory: FileURL(url: directory)!)
        let retriever = AssetRetriever(
            formatSniffer: DefaultFormatSniffer(),
            resourceFactory: DefaultResourceFactory(httpClient: DefaultHTTPClient()),
            archiveOpener: DefaultArchiveOpener(),
        )
        self.retriever = retriever
        guard let asset = await retriever.retrieve(container: container).getOrNil() else {
            probe("FATAL: could not retrieve an asset from the fixture directory")
            exit(2)
        }
        let publication = try await PublicationOpener(parser: EPUBParser())
            .open(asset: asset, allowUserInteraction: false)
            .get()
        self.publication = publication
        probe("opened publication with \(publication.readingOrder.count) resources")

        var chosen: Link?
        for candidate in publication.readingOrder where candidate.href.contains(savedChapter) {
            chosen = candidate
            break
        }
        guard let link = chosen, let linkURL = RelativeURL(epubHREF: link.href) else {
            probe("FATAL: no \(savedChapter) in the reading order")
            exit(2)
        }

        // The position a returning reader would be restored to.
        let fragments: [String]
        let progression: Double?
        switch locatorMode {
            case "fragment-real":
                fragments = [realFragment]
                progression = savedProgression
            case "fragment-bogus":
                fragments = [bogusFragment]
                progression = savedProgression
            case "fragment-only":
                fragments = [bogusFragment]
                progression = nil
            default:
                fragments = []
                progression = savedProgression
        }
        let saved = Locator(
            href: linkURL,
            mediaType: link.mediaType ?? .xhtml,
            locations: Locator.Locations(
                fragments: fragments,
                progression: progression,
            ),
        )
        self.saved = saved
        probe(
            "locator mode \(locatorMode): fragments=\(fragments) progression=\(progression.map(String.init(describing:)) ?? "nil")"
        )

        let navigator = try EPUBNavigatorViewController(
            publication: publication,
            initialLocation: saved,
            config: .init(),
            httpServer: GCDHTTPServer(assetRetriever: retriever, logLevel: 0),
        )
        self.navigator = navigator
        navigator.delegate = self

        start = Date()
        probe("restoring \(link.href) with mode \(locatorMode)")
        root.addChild(navigator)
        navigator.view.frame = root.view.bounds
        root.view.addSubview(navigator.view)
        navigator.didMove(toParent: root)
    }

    /// Where the reader ended up, which is the only thing they can see.
    private func measureAndFinish() async {
        var fraction = "n/a"
        if let spread = navigator {
            for _ in 0..<10 {
                if case .success(let value as String) = await spread.evaluateJavaScript(
                    geometryScript
                ),
                    let data = value.data(using: .utf8),
                    let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                    let value = json["scrolledFraction"] as? Double
                {
                    fraction = String(format: "%.3f", value)
                    break
                }
                try? await Task.sleep(nanoseconds: 300_000_000)
            }
        }
        var anchors = "n/a"
        if let spread = navigator {
            for _ in 0..<10 {
                if case .success(let value as String) = await spread.evaluateJavaScript(
                    "sessionStorage.getItem('__probeAnchors') || '[]'"
                ) {
                    anchors = value
                    break
                }
                try? await Task.sleep(nanoseconds: 300_000_000)
            }
        }
        let reported = navigator?.currentLocation?.locations.progression
        let starts = seen.filter {
            $0.contains("progression=0.0 ") || $0.contains("progression=0 ")
        }
        probe("scrollToId calls recorded in the web view: \(anchors)")
        probe(
            "--- \(seen.count) locationDidChange events, \(starts.count) at the start of the chapter"
        )
        for event in seen {
            probe("  \(event)")
        }
        let verdict: String
        if fraction == "n/a" {
            verdict = "UNKNOWN"
        } else if let value = Double(fraction), value < 0.05 {
            verdict = "AT THE START OF THE CHAPTER"
        } else {
            verdict = "restored"
        }
        probe(
            "RESULT mode=\(locatorMode) fixture=\(fixtureName) fragment=\(realFragment) endedUpAt=\(fraction) navigatorProgression=\(reported.map(String.init(describing:)) ?? "nil") verdict=\(verdict)"
        )
        exit(0)
    }

    private func finish() {
        Task { [weak self] in
            await self?.measureAndFinish()
        }
    }

    // MARK: - EPUBNavigatorDelegate

    func navigator(_ navigator: any Navigator, locationDidChange locator: Locator) {
        let reported = locator.locations.progression
        let entry =
            "t=\(elapsed())ms [\(scenario)] href=\(locator.href.string) progression=\(reported.map { String($0) } ?? "nil")"
        seen.append(entry)
        probe("locationDidChange \(entry)")

        guard let spread = navigator as? EPUBNavigatorViewController else {
            return
        }
        let script = epubViewVisibilityScript(
            navigatorProgression: reported ?? 0,
            savedProgression: savedProgression,
        )
        Task { [weak self] in
            guard let self = self else {
                return
            }
            let anchor = await Self.describeAnchor(spread: spread, id: realFragment)
            let geometry = await spread.evaluateJavaScript(geometryScript)
            probe("      anchor \(realFragment): \(anchor)")
            let visible = await spread.evaluateJavaScript(script)
            probe("      web view: \(Self.describe(geometry))")
            probe(
                "      EPUBView's guard was told \"saved locator on screen? \(Self.describe(visible))\""
            )
        }
    }

    func navigator(
        _ navigator: EPUBNavigatorViewController,
        setupUserScripts userContentController: WKUserContentController,
    ) {
        userContentController.addUserScript(
            WKUserScript(
                source: anchorTracer,
                injectionTime: .atDocumentEnd,
                forMainFrameOnly: true,
            )
        )
    }

    func navigator(_ navigator: any Navigator, presentError error: NavigatorError) {
        probe("navigator presented an error [\(scenario)]: \(error)")
    }

    func navigator(_ navigator: any Navigator, didJumpTo locator: Locator) {
        probe(
            "didJumpTo t=\(elapsed())ms [\(scenario)] progression=\(locator.locations.progression.map { String($0) } ?? "nil")"
        )
    }

    /// Is the saved fragment still in the document at that instant, and where is
    /// it sitting? This is what `readium.scrollToId` acts on: it scrolls to
    /// `getBoundingClientRect()`, and returns true whenever the element exists.
    private static func describeAnchor(spread: EPUBNavigatorViewController, id: String) async
        -> String
    {
        let script = """
            (function() {
                const element = document.getElementById("\(id)");
                if (!element) return "absent";
                const rect = element.getBoundingClientRect();
                const rects = element.getClientRects().length;
                return "x=" + Math.round(rect.x) + " y=" + Math.round(rect.y)
                    + " w=" + Math.round(rect.width) + " clientRects=" + rects
                    + " docWidth=" + Math.round(document.scrollingElement.scrollWidth)
                    + " bodyWidth=" + Math.round(document.body.getBoundingClientRect().width);
            })();
            """
        return Self.describe(await spread.evaluateJavaScript(script))
    }

    private static func describe(_ result: Result<Any, Error>?) -> String {
        switch result {
            case .success(let value as Bool):
                return value ? "true" : "false"
            case .success(let value):
                return "\(value)"
            case .failure(let error):
                return "error(\(error))"
            case nil:
                return "none"
        }
    }
}

UIApplicationMain(
    CommandLine.argc,
    CommandLine.unsafeArgv,
    nil,
    "ProbeAppDelegate",
)
