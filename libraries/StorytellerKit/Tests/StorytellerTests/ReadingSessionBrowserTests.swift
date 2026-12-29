#if os(macOS)
import Foundation
import Testing

@testable import StorytellerAppleKit
@testable import StorytellerKit

/// Real ReadingSession, engine timer, both bridge endpoints and paginator.
/// Only the audio clock and progress storage are fakes. Opt in after installing
/// the browser-test dependencies: STORYTELLER_READER_BROWSER_TESTS=1 swift test
/// --filter ReadingSessionBrowserTests.
@StorytellerUIActor
@Suite(
    "Reading session in a real browser",
    .serialized,
    .enabled(if: ProcessInfo.processInfo.environment["STORYTELLER_READER_BROWSER_TESTS"] == "1"),
)
struct ReadingSessionBrowserTests {
    @Test func pageBookmarkStaysAtItsSentenceAfterReconciliation() async throws {
        let h = try await ProtocolTestSession.make()
        let reader = try SessionBrowser(browser: "webkit", fixture: "bookmark")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        h.session.selectTextSection(12, href: "chapter-13.xhtml")
        try await reader.waitUntil("original chapter settles") {
            h.session.readerLocation?.sectionIndex == 12 && h.session.navigation.pending == nil
                && h.session.navigation.syncTask == nil
        }

        let locator = try JSONDecoder().decode(BookLocator.self, from: Data("""
            {"href":"chapter-10.xhtml","type":"application/xhtml+xml","locations":{
                "fragments":["chapter2-s43"],
                "partialCfi":"epubcfi(/6/20!/4/32,/16[chapter2-s43],/16[chapter2-s43])"}}
            """.utf8))
        let bookmark = Highlight(
            bookID: h.session.bookID, locator: locator, text: "Bookmarked sentence.", color: nil)
        let player = EbookPlayerViewModel(bookData: nil, session: h.session)
        player.commsBridge = bridge
        await player.navigateToHighlight(bookmark)
        _ = await h.session.ensureSynced()
        try await reader.waitUntil("bookmark navigation settles") {
            h.session.navigation.pending == nil && h.session.navigation.syncTask == nil
        }
        #expect(await h.session.ensureSynced() == .synced)
        let chapters = try await reader.evaluate("""
            window.reader.snapshot().relocations.map(r => r.sectionIndex)
                .filter((section, i, all) => section !== all[i - 1]).join(",")
            """)
        try #require(chapters == "0,12,9")
        #expect(try await reader.visibleArea("chapter2-s43") > 0)
    }

    @Test(arguments: ["webkit", "chromium"], [false, true])
    func manualPageTurnsSelectTheFirstWholeSentence(browser: String, playing: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: browser, fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        #expect(await h.session.ensureSynced(reason: "browser setup") == .synced)
        await h.session.installPlaybackObservation()
        if playing { try await h.session.play() }

        var page = try #require(h.session.readerLocation?.pageIndex)
        var sawLeadingSplitSentence = false
        // Visit several pages, then turn back repeatedly. A newly selected
        // sentence must belong fully to the destination, not the previous page.
        for direction in [1, 1, 1, -1, -1, -1, 1, -1] {
            page += direction
            if direction > 0 { h.session.turnPageRight() } else { h.session.turnPageLeft() }
            try await reader.waitUntil("manual turn completes on page \(page)") {
                h.session.readerLocation?.pageIndex == page && h.session.navigation.pending == nil
                    && h.session.navigation.syncTask == nil
            }
            let expected = try await reader.firstWholeSentence()
            let snapshot = try await bridge.readingSnapshot()
            if snapshot.visibleIDs?.first != expected { sawLeadingSplitSentence = true }
            #expect(await h.engine.getBackgroundSyncData()?.fragment == expected)
            #expect(h.session.playback.accepted?.locations?.fragments == [expected])
            #expect(await h.engine.getCurrentState()?.isPlaying == playing)
            if playing { #expect(try await reader.highlightedID() == expected) }
        }
        #expect(sawLeadingSplitSentence)
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    private func pageTurnEntries() -> [SMILEntry] {
        (0..<120).map { (index: Int) -> SMILEntry in
            let begin = Double(index) * 10
            return SMILEntry(
                textId: "sentence-\(index)",
                textHref: "chapter-0.xhtml",
                audioFile: "audio",
                begin: begin,
                end: begin + 10,
                cumSumAtEnd: begin + 10,
            )
        }
    }

    private func chapterEntries() -> [SMILEntry] {
        (0..<240).map { (index: Int) -> SMILEntry in
            let begin = Double(index) * 10
            return SMILEntry(
                textId: "sentence-\(index % 120)",
                textHref: "chapter-\(index / 120).xhtml",
                audioFile: "audio",
                begin: begin,
                end: begin + 10,
                cumSumAtEnd: begin + 10,
            )
        }
    }

    @Test(arguments: [false, true])
    func physicalSwipesCommitOnlyChangedPagesAndPreserveVisibleAudio(playing: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: "chromium", fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        #expect(await h.session.ensureSynced(reason: "browser setup") == .synced)
        await h.session.installPlaybackObservation()
        if playing { try await h.session.play() }
        try await h.engine.seek(to: 41)
        await h.session.acceptAudioPosition()
        #expect(await h.session.ensureSynced(reason: "split sentence setup") == .synced)
        try await reader.waitUntil("session idle before swiping") {
            h.session.navigation.syncTask == nil
        }

        let initialSeeks = await h.factory.player.seeks.count
        let initialWrites = await h.progress.writes.count
        var navigations = 0
        h.session.onUserNavigation = { navigations += 1 }
        var page = try #require(h.session.readerLocation?.pageIndex)
        var committed = 0
        // Sentence 4 straddles pages 1 and 2. Both a snap back and a completed
        // swipe to its other half must preserve the exact audio time.
        for (direction, canceled) in [
            (1, true), (1, false), (-1, true), (-1, false), (1, false),
        ] {
            if !canceled {
                page += direction
                committed += 1
            }
            try await reader.swipe(direction, canceled: canceled)
            try await reader.waitUntil("physical swipe settles on page \(page)") {
                let snapshot = try await bridge.readingSnapshot()
                return snapshot.gesture == nil && h.session.readerLocation?.pageIndex == page
                    && h.session.navigation.syncTask == nil
            }
            #expect(navigations == committed)
            #expect(try await reader.visibleArea("sentence-4") > 0)
            #expect(await h.engine.getBackgroundSyncData()?.fragment == "sentence-4")
            #expect(await h.factory.player.currentTime == 41)
            #expect(await h.factory.player.seeks.count == initialSeeks)
            #expect(await h.progress.writes.count == initialWrites)
            #expect(await h.engine.getCurrentState()?.isPlaying == playing)
        }

        // Once the playhead leaves the viewport, choose a fully visible sentence.
        // Subsequent backwards swipes must not stick to a leading split fragment.
        for direction in [1, -1, -1] {
            page += direction
            try await reader.swipe(direction)
            try await reader.waitUntil("swipe selects a new position on page \(page)") {
                let snapshot = try await bridge.readingSnapshot()
                return snapshot.gesture == nil && h.session.readerLocation?.pageIndex == page
                    && h.session.navigation.syncTask == nil
            }
            let expected = try await reader.firstWholeSentence()
            #expect(await h.engine.getBackgroundSyncData()?.fragment == expected)
            #expect(h.session.playback.accepted?.locations?.fragments == [expected])
            #expect(await h.engine.getCurrentState()?.isPlaying == playing)
            if playing { #expect(try await reader.highlightedID() == expected) }
            if !playing, direction == 1 {
                #expect(!h.session.canSnapBack)
                let receive = bridge.onReadingState
                defer { bridge.onReadingState = receive }
                var samples = 0
                bridge.onReadingState = { snapshot in
                    receive?(snapshot)
                    samples += 1
                    #expect(!h.session.freeBrowseIndicatorActive)
                }
                try await reader.swipe(-1, canceled: true)
                try await reader.waitUntil("canceled swipe settles away from audio") {
                    let snapshot = try await bridge.readingSnapshot()
                    return samples > 0 && snapshot.gesture == nil && h.session.navigation.syncTask == nil
                }
                #expect(!h.session.freeBrowseIndicatorActive)
            }
        }

        await h.session.toggleFreeBrowse()
        _ = await h.session.ensureSynced()
        let seeks = await h.factory.player.seeks.count
        let writes = await h.progress.writes.count
        let fragment = await h.engine.getBackgroundSyncData()?.fragment
        let previousGesture = try await reader.lastCompletedGesture()?.id
        try await reader.swipe(1)
        try await reader.waitUntil("free browse swipe settles") {
            let snapshot = try await bridge.readingSnapshot()
            return try await reader.lastCompletedGesture()?.id != previousGesture
                && snapshot.gesture == nil && h.session.isBrowsing
                && h.session.navigation.syncTask == nil
        }
        #expect(await h.factory.player.seeks.count == seeks)
        #expect(await h.progress.writes.count == writes)
        #expect(await h.engine.getBackgroundSyncData()?.fragment == fragment)
        #expect(await h.engine.getCurrentState()?.isPlaying == playing)
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    @Test(arguments: [false, true])
    func overlappingTouchesKeepTheWholeGestureDestination(playing: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: "chromium", fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        #expect(await h.session.ensureSynced(reason: "browser setup") == .synced)
        await h.session.installPlaybackObservation()
        if playing { try await h.session.play() }
        var navigations = 0
        h.session.onUserNavigation = { navigations += 1 }
        var page = try #require(h.session.readerLocation?.pageIndex)
        for gap in [0, 30, 80, 150] {
            let before = navigations
            page += 1
            try await reader.swipe(1, repeatAfterMilliseconds: gap)
            try await reader.waitUntil("overlapping touches commit page \(page)") {
                let snapshot = try await bridge.readingSnapshot()
                return snapshot.gesture == nil && snapshot.location?.pageIndex == page
                    && h.session.navigation.syncTask == nil
            }
            let expected = try await reader.firstWholeSentence()
            #expect(navigations == before + 1)
            #expect(await h.engine.getBackgroundSyncData()?.fragment == expected)
            #expect(h.session.playback.accepted?.locations?.fragments == [expected])
            #expect(await h.progress.writes.last?.0.locations?.fragments == [expected])
            #expect(await h.engine.getCurrentState()?.isPlaying == playing)
        }
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    @Test(arguments: ["webkit", "chromium"])
    func verticalTextNavigationDoesNotRequireSplitTimingGeometry(browser: String) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: browser, fixture: "vertical")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        h.session.scheduleReconciliation(reason: "browser setup")
        try await reader.waitUntil("vertical reader restores its visible playhead") {
            let snapshot = try await bridge.readingSnapshot()
            return h.session.navigation.snapshot?.documentID == snapshot.documentID
                && h.session.lastSyncResult == .synced && h.session.navigation.syncTask == nil
        }
        var selectedNewSentence = false
        for _ in 0..<2 {
            let page = try #require(h.session.readerLocation?.pageIndex)
            let previous = try #require(await h.engine.getBackgroundSyncData()?.fragment)
            h.session.requestReaderNavigation(
                ReaderTarget(kind: "next", animated: false),
                reason: .userFlippedPage,
            )
            try await reader.waitUntil("vertical page turn commits its destination") {
                h.session.readerLocation?.pageIndex == page + 1
                    && h.session.navigation.pending == nil
                    && h.session.navigation.syncTask == nil
            }
            let stillVisible = try await reader.visibleArea(previous) > 0
            let expected = stillVisible ? previous : try await reader.firstWholeSentence()
            selectedNewSentence = selectedNewSentence || !stillVisible
            #expect(await h.engine.getBackgroundSyncData()?.fragment == expected)
            #expect(h.session.playback.accepted?.locations?.fragments == [expected])
            let snapshot = try await bridge.readingSnapshot(
                playhead: ReaderPlayhead(sectionIndex: 0, textId: expected)
            )
            #expect(snapshot.playhead?.visible == true)
            #expect(snapshot.playhead?.visibleRatio == nil)
            #expect(snapshot.playhead?.offScreenRatio == nil)
        }
        #expect(selectedNewSentence)
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    @Test(arguments: [false, true], [false, true])
    func reflowCancelsUnfinishedInputWithoutChangingReadingPosition(audio: Bool, dragging: Bool)
        async throws
    {
        let h = try await ProtocolTestSession.make(
            audio: audio,
            audioEntries: pageTurnEntries(),
        )
        let reader = try SessionBrowser(browser: "chromium", fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        #expect(await h.session.ensureSynced(reason: "browser setup") == .synced)
        if audio {
            try await h.engine.seek(to: 401)
            await h.session.acceptAudioPosition()
            #expect(await h.session.ensureSynced(reason: "reflow setup") == .synced)
        } else {
            h.session.requestReaderNavigation(
                ReaderTarget(kind: "href", value: "chapter-0.xhtml#sentence-40"),
                reason: .userSelectedChapter,
            )
        }
        try await reader.waitUntil("position established before touch") {
            let visible = try await reader.visibleArea("sentence-40")
            return h.session.navigation.pending == nil && h.session.navigation.syncTask == nil
                && visible > 0
        }
        let preservedRange =
            audio
            ? """
            (() => { const r = window.reader.document().createRange();
                r.selectNodeContents(window.reader.document().getElementById('sentence-40')); \
            return r; })()
            """ : "window.reader.visibleTextRange()"
        _ = try await reader.evaluate("window.preservedRange = \(preservedRange); null")
        let before = try await bridge.readingSnapshot()
        let position = h.session.playback.accepted
        let writes = await h.progress.writes.count
        var navigations = 0
        h.session.onUserNavigation = { navigations += 1 }
        try await reader.resizeWhileTouching(height: 480, dragging: dragging)
        try await reader.waitUntil("reflow and touch finish") {
            let snapshot = try await bridge.readingSnapshot()
            return snapshot.gesture == nil && h.session.navigation.syncTask == nil
        }
        let after = try await bridge.readingSnapshot()
        #expect(after.location?.pageIndex != before.location?.pageIndex)
        let remainingArea =
            Double(
                try await reader.evaluate(
                    "String(window.reader.geometry(window.preservedRange).visibleArea)"
                ) ?? ""
            ) ?? 0
        #expect(remainingArea > 0)
        #expect(navigations == 0)
        #expect(!h.session.isBrowsing)
        #expect(h.session.playback.accepted == position)
        #expect(await h.progress.writes.count == writes)
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    @Test(arguments: ["webkit", "chromium"])
    func scrollingFollowsEachAudioSentenceBeforeItLeavesTheViewport(browser: String) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: browser, fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        _ = try await reader.evaluate("window.reader.scrollingMode()")
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        try await h.engine.seek(to: 401)
        await h.session.acceptAudioPosition()
        let setup = await h.session.ensureSynced(reason: "scroll setup")
        try await reader.waitUntil("scroll setup settles after \(setup)") {
            h.session.lastSyncResult == .synced && h.session.navigation.pending == nil
                && h.session.navigation.syncTask == nil
        }
        await h.session.installPlaybackObservation()
        try await h.session.play()
        try await reader.waitUntil("playback starts") {
            h.session.lastSyncResult == .synced && h.session.navigation.pending == nil
                && h.session.navigation.syncTask == nil
        }
        let seeks = await h.factory.player.seeks.count

        for index in 41...43 {
            let id = "sentence-\(index)"
            #expect(try await reader.visibleArea(id) > 0)
            await h.factory.player.advance(to: Double(index) * 10 + 1)
            try await reader.waitUntil("audio follows \(id)") {
                // The highlight lands before reconciliation is scheduled; wait for the scroll.
                try await reader.highlightedID() == id
                    && h.session.navigation.confirmed?.target.textId == id
                    && h.session.navigation.pending == nil
                    && h.session.navigation.syncTask == nil
            }
            let distance = try await reader.evaluate(
                """
                (() => {
                    const { rects, clip } = window.reader.measure('\(id)');
                    const middle = (Math.min(...rects.map(r => r.top)) +
                        Math.max(...rects.map(r => r.bottom))) / 2;
                    return String(Math.abs(middle - (clip.top + clip.bottom) / 2));
                })()
                """
            )
            #expect(try #require(Double(distance ?? "")) < 2)
            #expect(try await bridge.readingSnapshot().navigationBlocked == false)
            #expect(await h.factory.player.seeks.count == seeks)
        }
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    @Test(arguments: ["webkit", "chromium"])
    func scrollingFreeBrowseHoldsTheViewportWhileAudioContinues(browser: String) async throws {
        let h = try await ProtocolTestSession.make(
            audio: true,
            audioEntries: pageTurnEntries(),
        )
        let reader = try SessionBrowser(browser: browser, fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        _ = try await reader.evaluate("window.reader.scrollingMode()")
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        try await h.engine.seek(to: 401)
        await h.session.acceptAudioPosition()
        let setup = await h.session.ensureSynced(reason: "scroll setup")
        try await reader.waitUntil("scroll setup settles after \(setup)") {
            h.session.lastSyncResult == .synced && h.session.navigation.pending == nil
                && h.session.navigation.syncTask == nil
        }
        await h.session.installPlaybackObservation()
        try await h.session.play()
        try await reader.waitUntil("playback starts") {
            h.session.lastSyncResult == .synced && h.session.navigation.pending == nil
                && h.session.navigation.syncTask == nil
        }
        let seeks = await h.factory.player.seeks.count

        await h.session.toggleFreeBrowse()
        _ = await h.session.ensureSynced()
        try await reader.wheel(1200)
        try await reader.waitUntil("free browse scroll is accepted") {
            let snapshot = try await bridge.readingSnapshot()
            return try await reader.lastCompletedGesture() != nil && h.session.isBrowsing && snapshot.gesture == nil
                && h.session.navigation.syncTask == nil
        }
        #expect(h.session.isFreeBrowsing)
        #expect(try await reader.evaluate("String(Boolean(window.reader.document().getElementById('storyteller-scroll-browse-selection')))") == "true")
        let gesture = try #require(try await reader.lastCompletedGesture())
        #expect(h.session.readerLocation?.cfi == gesture.location?.cfi)
        await h.factory.player.advance(to: 411)
        try await reader.waitUntil("audio advances during free browse") {
            h.session.audioState?.currentFragment == "chapter-0.xhtml#sentence-41"
                && h.session.navigation.syncTask == nil
        }
        #expect(h.session.readerLocation?.cfi == gesture.location?.cfi)
        #expect(await h.factory.player.seeks.count == seeks)
        #expect(await h.engine.getCurrentState()?.isPlaying == true)

        await h.session.pause()
        _ = await h.session.ensureSynced()
        try await h.session.play()
        _ = await h.session.ensureSynced()
        #expect(h.session.isFreeBrowsing)
        #expect(h.session.readerLocation?.cfi == gesture.location?.cfi)
        #expect(await h.factory.player.currentTime == 411)

        await h.session.returnToPlayhead()
        #expect(!h.session.isBrowsing)
        #expect(h.session.isFreeBrowsing)
        #expect(!h.session.canSnapBack)
        #expect(try await reader.evaluate("String(Boolean(window.reader.document().getElementById('storyteller-scroll-browse-selection')))") == "true")
        #expect(try await reader.visibleArea("sentence-41") > 0)
        #expect(await h.factory.player.seeks.count == seeks)
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    @Test(arguments: ["webkit", "chromium"])
    func scrollingPreservesTheSentenceStillRenderedInTheMargin(browser: String) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: browser, fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        #expect(await h.session.ensureSynced(reason: "browser setup") == .synced)
        _ = try await reader.evaluate("window.reader.scrollingMode()")
        try await h.engine.seek(to: 51)
        await h.session.acceptAudioPosition()
        #expect(await h.session.ensureSynced(reason: "scroll setup") == .synced)
        let seeks = await h.factory.player.seeks.count
        let distance = try #require(
            Int(
                try await reader.evaluate(
                    """
                    (() => {
                        const { rects, clip } = window.reader.measure('sentence-5');
                        return String(Math.floor(Math.max(...rects.map(r => r.bottom)) - clip.top \
                    - 4));
                    })()
                    """
                ) ?? ""
            )
        )
        try await reader.wheel(distance)
        try await reader.waitUntil("first scroll completes") {
            let snapshot = try await bridge.readingSnapshot()
            return try await reader.lastCompletedGesture() != nil
                && snapshot.gesture == nil && h.session.navigation.syncTask == nil
        }
        let firstGesture = try #require(try await reader.lastCompletedGesture())
        #expect(h.session.readerLocation?.cfi == firstGesture.location?.cfi)
        #expect(try await reader.visibleArea("sentence-5") > 0)
        #expect(await h.factory.player.currentTime == 51)
        #expect(await h.factory.player.seeks.count == seeks)
        try await reader.wheel(400)
        try await reader.waitUntil("scroll beyond the current sentence completes") {
            let snapshot = try await bridge.readingSnapshot()
            let seekCount = await h.factory.player.seeks.count
            return try await reader.lastCompletedGesture()?.id != firstGesture.id
                && snapshot.gesture == nil && h.session.navigation.syncTask == nil
                && seekCount > seeks
        }
        let secondGesture = try #require(try await reader.lastCompletedGesture())
        #expect(h.session.readerLocation?.cfi == secondGesture.location?.cfi)
        #expect(try await reader.visibleArea("sentence-5") == 0)
        let expected = try #require(
            try await reader.evaluate(
                """
                Array.from(window.reader.document().querySelectorAll('[id^="sentence-"]'))
                    .find(el => window.reader.measure(el.id).visibleArea > 0)?.id
                """
            )
        )
        #expect(await h.engine.getBackgroundSyncData()?.fragment == expected)
        #expect(h.session.playback.accepted?.locations?.fragments == [expected])
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    @Test(arguments: [false, true])
    func touchScrollingAcceptsTheSettledDestinationWithoutRecentering(playing: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: "chromium", fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        _ = try await reader.evaluate("window.reader.scrollingMode()")
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        try await h.engine.seek(to: 401)
        await h.session.acceptAudioPosition()
        _ = await h.session.ensureSynced(reason: "touch scroll setup")
        try await reader.waitUntil("touch scroll setup settles") {
            h.session.lastSyncResult == .synced && h.session.navigation.pending == nil
                && h.session.navigation.syncTask == nil
        }
        await h.session.installPlaybackObservation()
        if playing { try await h.session.play() }
        try await reader.waitUntil("playback settles") {
            h.session.lastSyncResult == .synced && h.session.navigation.pending == nil
                && h.session.navigation.syncTask == nil
        }

        for direction in [1, -1] {
            let previousGesture = try await reader.lastCompletedGesture()?.id
            try await reader.swipe(direction)
            try await reader.waitUntil("touch scrolling and momentum settle") {
                let snapshot = try await bridge.readingSnapshot()
                return try await reader.lastCompletedGesture()?.id != previousGesture
                    && snapshot.gesture == nil && !snapshot.navigationBlocked
                    && h.session.navigation.pending == nil && h.session.navigation.syncTask == nil
            }
            let gesture = try #require(try await reader.lastCompletedGesture())
            #expect(h.session.readerLocation?.cfi == gesture.location?.cfi)
            let firstVisibleSentence = try #require(
                try await reader.evaluate(
                    """
                    Array.from(window.reader.document().querySelectorAll('[id^="sentence-"]'))
                        .find(el => window.reader.measure(el.id).visibleArea > 0)?.id
                    """
                )
            )
            #expect(!h.session.isFreeBrowsing)
            #expect(await h.engine.getBackgroundSyncData()?.fragment == firstVisibleSentence)
            #expect(await h.engine.getCurrentState()?.isPlaying == playing)
        }
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    @Test(arguments: ["webkit", "chromium"])
    func terminalWheelEventPreservesThePausedScrollDestination(browser: String) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: browser, fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        _ = try await reader.evaluate("window.reader.scrollingMode()")
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        try await h.engine.seek(to: 401)
        await h.session.acceptAudioPosition()
        _ = await h.session.ensureSynced(reason: "scroll setup")
        try await reader.waitUntil("setup settles") {
            h.session.navigation.pending == nil && h.session.navigation.syncTask == nil
        }
        await h.session.installPlaybackObservation()
        try await h.session.play()
        await h.session.pause()

        var selectedNewSentence = false
        for _ in 0..<8 {
            let previous = try #require(await h.engine.getBackgroundSyncData()?.fragment)
            let time = await h.factory.player.currentTime
            let seeks = await h.factory.player.seeks.count
            let before = try #require(
                Double(
                    try await reader.evaluate(
                        "String(document.querySelector('foliate-view').renderer.start)"
                    ) ?? ""
                )
            )
            for _ in 0..<5 {
                try await reader.wheel(20)
                try await Task.sleep(for: .milliseconds(30))
            }
            try await reader.waitUntil("wheel movement reaches its destination") {
                Double(
                    try await reader.evaluate(
                        "String(document.querySelector('foliate-view').renderer.start)"
                    ) ?? ""
                ) ?? 0 >= before + 99
            }
            // Trackpads send a final stationary wheel event. Playwright's WebKit
            // driver drops zero deltas, so deliver that input event explicitly.
            _ = try await reader.evaluate(
                """
                window.reader.document().dispatchEvent(new WheelEvent('wheel', {
                    deltaY: 0, bubbles: true
                })); null
                """
            )
            _ = try await reader.evaluate("window.reader.settled().then(() => null)")
            try await reader.waitUntil("wheel sequence settles") {
                let snapshot = try await bridge.readingSnapshot()
                return snapshot.gesture == nil && !snapshot.navigationBlocked
                    && h.session.navigation.pending == nil && h.session.navigation.syncTask == nil
            }
            let after = try #require(
                Double(
                    try await reader.evaluate(
                        "String(document.querySelector('foliate-view').renderer.start)"
                    ) ?? ""
                )
            )
            #expect(abs(after - before - 100) <= 1)
            let expected: String
            if try await reader.visibleArea(previous) > 0 {
                expected = previous
                #expect(await h.factory.player.currentTime == time)
                #expect(await h.factory.player.seeks.count == seeks)
            } else {
                selectedNewSentence = true
                expected = try #require(
                    try await reader.evaluate(
                        """
                        Array.from(window.reader.document().querySelectorAll('[id^="sentence-"]'))
                            .find(el => window.reader.measure(el.id).visibleArea > 0)?.id
                        """
                    )
                )
            }
            #expect(await h.engine.getBackgroundSyncData()?.fragment == expected)
            #expect(h.session.playback.accepted?.locations?.fragments == [expected])
        }
        #expect(selectedNewSentence)
        #expect(await h.engine.getCurrentState()?.isPlaying == false)
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    /// Opens a page-mode session at the start of the narration and waits for it to settle.
    private func openPageSession(
        _ h: ProtocolTestSession,
        _ reader: SessionBrowser,
        playing: Bool,
    ) async throws -> ReaderBridge {
        try await reader.waitUntil("browser loads") { reader.ready }
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        try await h.engine.seek(to: 1)
        await h.session.acceptAudioPosition()
        _ = await h.session.ensureSynced(reason: "page session setup")
        await h.session.installPlaybackObservation()
        if playing { try await h.session.play() }
        try await reader.waitUntil("page session settles") {
            let snapshot = try await bridge.readingSnapshot()
            return h.session.lastSyncResult == .synced && h.session.navigation.pending == nil
                && h.session.navigation.syncTask == nil && !snapshot.navigationBlocked
        }
        return bridge
    }

    @Test func relinkAtSwipeReleasePreservesAudioProgress() async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: "chromium", fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        let bridge = try await openPageSession(h, reader, playing: false)
        await h.session.toggleFreeBrowse()
        _ = await h.session.ensureSynced()
        try await reader.swipe(1)
        try await reader.waitUntil("first swipe disconnects the reader") {
            let snapshot = try await bridge.readingSnapshot()
            return snapshot.gesture == nil && h.session.canSnapBack && h.session.navigation.syncTask == nil
        }

        let writes = await h.progress.writes.count
        let seeks = await h.factory.player.seeks.count
        try await reader.swipe(1)
        #expect(h.session.canSnapBack)
        // Tap the link on release, before the second swipe settles.
        await h.session.returnToPlayhead()
        try await reader.waitUntil("relink finishes after the swipe") {
            let snapshot = try await bridge.readingSnapshot()
            return snapshot.gesture == nil && !snapshot.navigationBlocked && !h.session.canSnapBack
                && h.session.navigation.pending == nil && h.session.navigation.syncTask == nil
        }
        #expect(h.session.isFreeBrowsing)
        #expect(await h.factory.player.seeks.count == seeks)
        #expect(await h.progress.writes.count == writes)
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "sentence-0")
        #expect(try await reader.visibleArea("sentence-0") > 0)
    }

    /// A fast flick can lift before the browser delivers its first scroll event. The momentum
    /// that follows is still the user's page turn and must not rubber-band back to the playhead.
    @Test(arguments: ["webkit", "chromium"], [false, true])
    func aFlickThatLiftsBeforeScrollingTurnsThePage(browser: String, playing: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: browser, fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        let bridge = try await openPageSession(h, reader, playing: playing)
        var navigations = 0
        h.session.onUserNavigation = { navigations += 1 }
        var page = try #require(h.session.readerLocation?.pageIndex)
        for direction in [1, 1, -1, 1] {
            page += direction
            let before = navigations
            _ = try await reader.evaluate("window.reader.flick(\(direction))")
            // Only an accepted user page turn counts a navigation. A rubber band projects
            // back to the playhead instead, so this wait times out.
            try await reader.waitUntil("flick is accepted on page \(page)") {
                let snapshot = try await bridge.readingSnapshot()
                return navigations == before + 1 && snapshot.gesture == nil
                    && !snapshot.navigationBlocked && snapshot.location?.pageIndex == page
                    && h.session.navigation.pending == nil && h.session.navigation.syncTask == nil
            }
            let expected = try await reader.firstWholeSentence()
            #expect(await h.engine.getBackgroundSyncData()?.fragment == expected)
            #expect(h.session.playback.accepted?.locations?.fragments == [expected])
            #expect(await h.engine.getCurrentState()?.isPlaying == playing)
        }
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    /// iOS WebKit delivers no touch events for a touch that lands while it still considers the
    /// scroller moving, so the page sees only the scroll. That scroll is still the user's page
    /// turn and must not rubber-band back to the playhead.
    @Test(arguments: ["webkit", "chromium"], [false, true])
    func aScrollWithoutTouchEventsTurnsThePage(browser: String, playing: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: browser, fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        let bridge = try await openPageSession(h, reader, playing: playing)
        var navigations = 0
        h.session.onUserNavigation = { navigations += 1 }
        var page = try #require(h.session.readerLocation?.pageIndex)
        for direction in [1, 1, -1, 1] {
            page += direction
            let before = navigations
            _ = try await reader.evaluate("window.reader.flick(\(direction), { touch: false, delay: 0 })")
            // Only an accepted user page turn counts a navigation. A rubber band projects
            // back to the playhead instead, so this wait times out.
            try await reader.waitUntil("scroll is accepted on page \(page)") {
                let snapshot = try await bridge.readingSnapshot()
                return navigations == before + 1 && snapshot.gesture == nil
                    && !snapshot.navigationBlocked && snapshot.location?.pageIndex == page
                    && h.session.navigation.pending == nil && h.session.navigation.syncTask == nil
            }
            let expected = try await reader.firstWholeSentence()
            #expect(await h.engine.getBackgroundSyncData()?.fragment == expected)
            #expect(h.session.playback.accepted?.locations?.fragments == [expected])
            #expect(await h.engine.getCurrentState()?.isPlaying == playing)
        }
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    /// Finger jitter on a tap must not hold the renderer busy, which would hold up the tap's page
    /// turn.
    @Test(arguments: ["webkit", "chromium"])
    func aJitteryTapDoesNotBlockTheTapPageTurn(browser: String) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: browser, fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        let bridge = try await openPageSession(h, reader, playing: true)
        // Each check reads the renderer in the same evaluation as the touch, so it can't
        // miss a block that lasts only for the idle fallback.
        func flickBlocks(_ options: String) async throws -> Bool {
            try await reader.evaluate(
                """
                (window.reader.flick(1, \(options)),
                    String(window.reader.readingSnapshot().navigationBlocked))
                """
            ) == "true"
        }

        // 4 px of travel and no scroll, as from a margin tap. The tap's page turn must land.
        let page = try #require(h.session.readerLocation?.pageIndex)
        #expect(try await flickBlocks("{ travel: 4, scroll: false }") == false)
        h.session.turnPageRight()
        try await reader.waitUntil("the tap's page turn lands on page \(page + 1)") {
            h.session.readerLocation?.pageIndex == page + 1 && h.session.navigation.pending == nil
                && h.session.navigation.syncTask == nil
        }

        // A real drag that produces no scroll holds the renderer only briefly.
        #expect(try await flickBlocks("{ scroll: false }"))
        try await reader.waitUntil("unscrolled drag releases the renderer") {
            let snapshot = try await bridge.readingSnapshot()
            return snapshot.gesture == nil && !snapshot.navigationBlocked
        }
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    private func startPlayback(
        _ h: ProtocolTestSession,
        _ reader: SessionBrowser,
        scrolling: Bool,
        at time: TimeInterval,
    ) async throws -> ReaderBridge {
        try await reader.waitUntil("browser loads") { reader.ready }
        if scrolling { _ = try await reader.evaluate("window.reader.scrollingMode()") }
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        try await h.engine.seek(to: time)
        await h.session.acceptAudioPosition()
        _ = await h.session.ensureSynced(reason: "playback setup")
        await h.session.installPlaybackObservation()
        try await h.session.play()
        try await reader.waitUntil("playback settles") {
            let snapshot = try await bridge.readingSnapshot()
            return h.session.lastSyncResult == .synced && h.session.navigation.pending == nil
                && h.session.navigation.syncTask == nil && !snapshot.navigationBlocked
        }
        return bridge
    }

    @Test(arguments: ["webkit", "chromium"])
    func scrollModeMovesTheHighlightBeforeTheFollowScroll(browser: String) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: browser, fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        let bridge = try await startPlayback(h, reader, scrolling: true, at: 401)
        #expect(try await reader.highlightedID() == "sentence-40")
        #expect(try await reader.visibleArea("sentence-80") == 0)

        // Record visibility when the highlight lands. Polling could miss that moment.
        _ = try await reader.evaluate(
            """
            (() => {
                const target = window.reader.document().getElementById('sentence-80');
                window.visibleAtHighlight = null;
                new MutationObserver((_, observer) => {
                    if (!target.classList.contains('epub-media-overlay-active')) return;
                    window.visibleAtHighlight = window.reader.measure('sentence-80').visibleArea;
                    observer.disconnect();
                }).observe(target, { attributes: true, attributeFilter: ['class'] });
            })()
            """
        )
        await h.factory.player.advance(to: 801)
        try await reader.waitUntil("follow scroll reveals the new sentence") {
            let snapshot = try await bridge.readingSnapshot()
            return try await reader.visibleArea("sentence-80") > 0 && !snapshot.navigationBlocked
                && h.session.navigation.pending == nil && h.session.navigation.syncTask == nil
        }
        #expect(try await reader.evaluate("String(window.visibleAtHighlight)") == "0")
        #expect(try await reader.highlightedID() == "sentence-80")
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    @Test(arguments: [false, true])
    func highlightAdvancesWhileATouchHoldsTheViewport(scrolling: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: pageTurnEntries())
        let reader = try SessionBrowser(browser: "chromium", fixture: "page-turns")
        defer {
            reader.close()
            Task { await h.close() }
        }
        let bridge = try await startPlayback(h, reader, scrolling: scrolling, at: 401)
        #expect(try await reader.highlightedID() == "sentence-40")

        try await reader.holdTouch(1)
        try await reader.waitUntil("touch owns the viewport") {
            try await bridge.readingSnapshot().gesture?.active == true
        }
        for (time, sentence) in [(411.0, "sentence-41"), (421.0, "sentence-42")] {
            await h.factory.player.advance(to: time)
            try await reader.waitUntil("\(sentence) is highlighted under the held touch") {
                try await reader.highlightedID() == sentence
            }
            #expect(try await bridge.readingSnapshot().gesture?.active == true)
        }

        try await reader.releaseTouch()
        try await reader.waitUntil("touch settles") {
            let snapshot = try await bridge.readingSnapshot()
            return snapshot.gesture == nil && !snapshot.navigationBlocked
                && h.session.navigation.syncTask == nil
        }
        #expect(await h.engine.getCurrentState()?.isPlaying == true)
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    @Test(arguments: [false, true])
    func narrationEnteringTheNextChapterUnderATouchClearsTheHighlight(scrolling: Bool)
        async throws
    {
        let h = try await ProtocolTestSession.make(audio: true, audioEntries: chapterEntries())
        let reader = try SessionBrowser(browser: "chromium", fixture: "chapters")
        defer {
            reader.close()
            Task { await h.close() }
        }
        let bridge = try await startPlayback(h, reader, scrolling: scrolling, at: 1191)
        #expect(try await reader.highlightedID() == "sentence-119")

        try await reader.holdTouch(1)
        try await reader.waitUntil("touch owns the viewport") {
            try await bridge.readingSnapshot().gesture?.active == true
        }
        await h.factory.player.advance(to: 1201)
        try await reader.waitUntil("the old chapter's highlight clears") {
            try await reader.highlightedID() == nil
        }
        let snapshot = try await bridge.readingSnapshot()
        #expect(snapshot.gesture?.active == true)
        #expect(snapshot.location?.sectionIndex == 0)

        // The destination depends on whether the drag commits.
        try await reader.releaseTouch()
        try await reader.waitUntil("touch settles") {
            let snapshot = try await bridge.readingSnapshot()
            return snapshot.gesture == nil && !snapshot.navigationBlocked
                && h.session.navigation.syncTask == nil
        }
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    @Test(arguments: ["webkit", "chromium"])
    func splitSentenceTurnsTheRealPageAndContinuesHighlighting(browser: String) async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        let reader = try SessionBrowser(browser: browser)
        defer { reader.close() }
        try await reader.waitUntil("browser loads") { reader.ready }
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        #expect(await h.session.ensureSynced(reason: "browser setup") == .synced)
        let anchor = ReaderPlayhead(sectionIndex: 0, textId: "s0")
        let before = try await bridge.readingSnapshot(playhead: anchor)
        #expect(before.playhead?.visible == true)
        #expect(try #require(before.playhead?.offScreenRatio) >= 0.9)
        let page = try #require(before.location?.pageIndex)
        let seeks = await h.factory.player.seeks.count

        await h.session.installPlaybackObservation()
        await h.progress.holdSaves()
        await h.factory.player.advance(to: 1)
        try await h.engine.play()
        try await reader.waitUntil("split turn queued during a progress save") {
            h.session.navigation.pending?.target.kind == "next"
        }
        #expect(await h.progress.savesWaiting > 0)
        await h.progress.releaseSaves()
        try await reader.waitUntil("page turns during the split sentence") {
            try await bridge.readingSnapshot(playhead: anchor).location?.pageIndex == page + 1
        }
        #expect(try await reader.highlightedID() == "s0")
        #expect(try await reader.visibleArea("s0") > 0)

        // The real engine timer publishes the next sentence. No manual sync,
        // page turn or pause can rescue the frozen reader here.
        await h.factory.player.advance(to: 11)
        try await reader.waitUntil("highlight follows the next sentence") {
            guard try await reader.highlightedID() == "s1" else { return false }
            return try await reader.visibleArea("s1") > 0
        }
        #expect(try await reader.visibleArea("s1") > 0)
        #expect(await h.factory.player.seeks.count == seeks)
        #expect(reader.errors.isEmpty)
        await h.close()
    }

    /// A part opener that is only a full-page image, sized in `vh` as in the book that exposed
    /// the bug. Its location's CFI covers nothing visible, so projecting it back fails, and each
    /// failure's relocation used to start the projection again. Turning onto it from the
    /// narrated chapter, by swipe or by tap (a page-turn command), must land there and settle.
    @Test(arguments: ["swipe", "tap"], [false, true])
    func turningOntoAnImageOnlyChapterSettlesThere(input: String, playing: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        let reader = try SessionBrowser(browser: "chromium", fixture: "image-chapter")
        defer {
            reader.close()
            Task { await h.close() }
        }
        try await reader.waitUntil("browser loads") { reader.ready }
        let bridge = ReaderBridge(js: reader)
        reader.bridge = bridge
        h.session.attachBridge(bridge)
        #expect(await h.session.ensureSynced(reason: "browser setup") == .synced)
        await h.session.installPlaybackObservation()
        if playing { try await h.session.play() }
        try await reader.waitUntil("session settles on the narrated chapter") {
            h.session.readerLocation?.sectionIndex == 0 && h.session.navigation.pending == nil
                && h.session.navigation.syncTask == nil
        }

        if input == "swipe" { try await reader.swipe(1) } else { h.session.turnPageRight() }
        try await reader.waitUntil("\(input) settles on the image chapter") {
            let snapshot = try await bridge.readingSnapshot()
            return snapshot.gesture == nil && h.session.readerLocation?.sectionIndex == 1
                && h.session.navigation.pending == nil && h.session.navigation.syncTask == nil
        }
        // A snap back or a projection retry loop keeps relocating the reader.
        let relocations = "window.reader.snapshot().relocations.length"
        let settled = try await reader.evaluate(relocations)
        try await Task.sleep(for: .seconds(1))
        #expect(try await reader.evaluate(relocations) == settled)
        #expect(h.session.readerLocation?.sectionIndex == 1)
        #expect(h.session.lastSyncResult == .synced)
        #expect(h.session.navigation.pending == nil)
        #expect(reader.errors.isEmpty)
        await h.close()
    }
}

@StorytellerUIActor
private final class SessionBrowser: JSEvaluating {
    private let process = Process()
    private let input = Pipe()
    private let output = Pipe()
    private var buffer = Data()
    private var pending: [String: CheckedContinuation<String?, Error>] = [:]
    private(set) var ready = false
    private(set) var errors: [String] = []
    weak var bridge: ReaderBridge?

    init(browser: String, fixture: String = "split-sentence") throws {
        let script = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
            .deletingLastPathComponent().appendingPathComponent("Browser/session-bridge.mjs")
        process.executableURL = URL(fileURLWithPath: "/usr/bin/env")
        process.arguments = ["node", script.path, browser, fixture]
        process.standardInput = input
        process.standardOutput = output
        process.standardError = FileHandle.standardError
        output.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let data = handle.availableData
            Task { @StorytellerUIActor [weak self] in self?.receive(data) }
        }
        try process.run()
    }

    func evaluate(_ script: String) async throws -> String? {
        try await request(["script": script])
    }

    func swipe(_ direction: Int, canceled: Bool = false, repeatAfterMilliseconds: Int? = nil)
        async throws
    {
        var input = ["swipe": String(direction), "canceled": String(canceled)]
        if let repeatAfterMilliseconds { input["repeatAfter"] = String(repeatAfterMilliseconds) }
        _ = try await request(input)
    }

    func resizeWhileTouching(height: Int, dragging: Bool) async throws {
        _ = try await request(["resizeHeld": String(height), "dragBeforeResize": String(dragging)])
    }
    func wheel(_ pixels: Int) async throws { _ = try await request(["wheel": String(pixels)]) }
    func holdTouch(_ direction: Int) async throws {
        _ = try await request(["hold": String(direction)])
    }
    func releaseTouch() async throws { _ = try await request(["release": "true"]) }

    private func request(_ values: [String: String]) async throws -> String? {
        let id = UUID().uuidString
        let data =
            try JSONEncoder().encode(values.merging(["id": id]) { _, value in value }) + Data([10])
        return try await withCheckedThrowingContinuation { continuation in
            pending[id] = continuation
            do { try input.fileHandleForWriting.write(contentsOf: data) } catch {
                pending.removeValue(forKey: id)?.resume(throwing: error)
            }
        }
    }

    private func receive(_ data: Data) {
        guard !data.isEmpty else {
            for continuation in pending.values {
                continuation.resume(throwing: ReaderBridgeError.jsNotAvailable)
            }
            pending.removeAll()
            return
        }
        buffer.append(data)
        while let newline = buffer.firstIndex(of: 10) {
            let line = buffer.subdata(in: buffer.startIndex..<newline)
            buffer.removeSubrange(buffer.startIndex...newline)
            guard let message = try? JSONSerialization.jsonObject(with: line) as? [String: Any]
            else { continue }
            if message["ready"] as? Bool == true { ready = true }
            if let state = message["state"],
                let data = try? JSONSerialization.data(withJSONObject: state),
                let snapshot = try? JSONDecoder().decode(ReaderSnapshot.self, from: data)
            {
                bridge?.onReadingState?(snapshot)
            }
            if let error = message["error"] as? String { errors.append(error) }
            if let id = message["id"] as? String, let continuation = pending.removeValue(forKey: id)
            {
                if let error = message["error"] as? String {
                    continuation.resume(
                        throwing: NSError(
                            domain: "SessionBrowser",
                            code: 1,
                            userInfo: [NSLocalizedDescriptionKey: error],
                        )
                    )
                } else {
                    continuation.resume(returning: message["result"] as? String)
                }
            }
        }
    }

    func highlightedID() async throws -> String? {
        try await evaluate(
            "window.reader.document().querySelector('.epub-media-overlay-active')?.id"
        )
    }

    func lastCompletedGesture() async throws -> ReaderGesture? {
        let json = try await evaluate(
            """
            JSON.stringify(window.reader.snapshot().messages
                .filter(m => m.name === 'ReadingState')
                .map(m => m.body.gesture)
                .findLast(g => g?.moved && !g.active) ?? null)
            """
        )
        return try JSONDecoder().decode(
            ReaderGesture?.self,
            from: Data((json ?? "null").utf8),
        )
    }

    func firstWholeSentence() async throws -> String {
        // Independent oracle: measure actual text glyphs rather than trusting
        // the list of fully visible IDs returned by the production bridge.
        try #require(
            try await evaluate(
                """
                Array.from(window.reader.document().querySelectorAll('[id^="sentence-"]'))
                    .find(el => window.reader.measure(el.id).ratio > 0.999)?.id
                """
            )
        )
    }

    func visibleArea(_ id: String) async throws -> Double {
        let argument = String(decoding: try JSONEncoder().encode(id), as: UTF8.self)
        return Double(
            try await evaluate("String(window.reader.measure(\(argument)).visibleArea)") ?? ""
        ) ?? 0
    }

    func waitUntil(_ description: String, condition: () async throws -> Bool) async throws {
        let deadline = Date().addingTimeInterval(8)
        while !(try await condition()) {
            guard Date() < deadline, process.isRunning else {
                throw NSError(
                    domain: "SessionBrowser",
                    code: 2,
                    userInfo: [NSLocalizedDescriptionKey: "Timed out: \(description); \(errors)"],
                )
            }
            try await Task.sleep(for: .milliseconds(20))
        }
    }

    func close() {
        try? input.fileHandleForWriting.close()
        output.fileHandleForReading.readabilityHandler = nil
        for continuation in pending.values {
            continuation.resume(throwing: ReaderBridgeError.jsNotAvailable)
        }
        pending.removeAll()
    }
}
#endif
