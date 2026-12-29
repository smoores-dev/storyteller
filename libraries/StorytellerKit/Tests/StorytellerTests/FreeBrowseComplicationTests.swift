import Foundation
import Testing

@testable import StorytellerKit

@StorytellerUIActor
@Suite("Free browse complications")
struct FreeBrowseComplicationTests {
    @Test(arguments: [false, true], [false, true])
    func ordinaryReadingStaysLinked(playing: Bool, scrolling: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true, freeBrowse: "always")
        if playing { try await h.session.play() }
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        if scrolling {
            var location = h.view.location
            location.flow = "scrolled"
            h.view.userGesture(at: location)
        } else {
            h.session.turnPageRight()
        }
        _ = await h.session.ensureSynced()
        #expect(!h.session.isBrowsing)
        #expect(!h.session.freeBrowseIndicatorActive)
        #expect(!h.session.canSnapBack)
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s1")
        #expect(!(await h.progress.writes.isEmpty))
        await h.close()
    }

    @Test(arguments: [false, true], [false, true])
    func onlyLinkReturnsToAudio(playing: Bool, snapBack: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        if playing { try await h.session.play() }
        await h.session.toggleFreeBrowse()
        _ = await h.session.ensureSynced()
        #expect(h.session.freeBrowseIndicatorActive)
        #expect(!h.session.canSnapBack)
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        h.session.turnPageRight()
        _ = await h.session.ensureSynced()
        #expect(h.session.canSnapBack)
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s0")
        h.view.commands.removeAll()
        if snapBack {
            await h.session.returnToPlayhead()
            #expect(h.view.commands.last?.textId == "s0")
        } else {
            await h.session.toggleFreeBrowse()
            _ = await h.session.ensureSynced()
            #expect(!h.view.commands.contains { $0.textId == "s0" })
        }
        #expect(await h.engine.getBackgroundSyncData()?.fragment == (snapBack ? "s0" : "s1"))
        #expect(await h.engine.getCurrentState()?.isPlaying == playing)
        #expect(!h.session.isBrowsing)
        #expect(h.session.freeBrowseIndicatorActive == snapBack)
        #expect(!h.session.canSnapBack)
        if snapBack {
            h.view.playheadVisible = false
            h.view.visibleIDs = ["s1"]
            h.view.fullyVisibleIDs = ["s1"]
            h.session.turnPageRight()
            _ = await h.session.ensureSynced()
            #expect(h.session.canSnapBack)
            #expect(await h.engine.getBackgroundSyncData()?.fragment == "s0")
            await h.session.returnToPlayhead()
            #expect(h.session.isFreeBrowsing)
            #expect(!h.session.canSnapBack)
            await h.session.toggleFreeBrowse()
            #expect(!h.session.isFreeBrowsing)
        }
        await h.close()
    }

    @Test func removingControlDuringReflowCannotLeaveBrowsingEnabled() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        await h.session.toggleFreeBrowse()
        h.view.navigationBlocked = true
        await h.session.disableFreeBrowse(complicationRemoved: true)
        #expect(!h.session.isFreeBrowsing)
        #expect(!h.session.isBrowsing)
        #expect(!h.session.canSnapBack)
        await h.close()
    }

    @Test func explicitBrowseDoesNotSeekOrReplaceAudioProgress() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        await h.session.toggleFreeBrowse()
        let before = await h.factory.player.seeks.count
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        h.session.turnPageRight()
        _ = await h.session.ensureSynced()
        #expect(h.session.isFreeBrowsing)
        #expect(await h.factory.player.seeks.count == before)
        #expect(h.session.playback.accepted?.locations?.fragments == ["s0"])
        await h.session.userSeekNarration(sectionIndex: 0, anchor: "s1", doubleTap: true)
        #expect(h.session.isFreeBrowsing)
        #expect(h.session.isBrowsing)
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s1")
        await h.close()
    }

    @Test func playAndPausePreserveTheBrowsedPageAndAudioTime() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.engine.seek(to: 4)
        await h.session.acceptAudioPosition()
        await h.session.toggleFreeBrowse()
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        h.session.turnPageRight()
        _ = await h.session.ensureSynced()
        let page = h.view.location
        let seeks = await h.factory.player.seeks.count
        h.view.commands.removeAll()
        for playing in [true, false, true] {
            try await h.session.togglePlayback()
            _ = await h.session.ensureSynced()
            #expect(await h.factory.player.playing == playing)
            #expect(await h.factory.player.currentTime == 4)
            #expect(await h.factory.player.seeks.count == seeks)
            #expect(h.session.isFreeBrowsing)
            #expect(h.session.canSnapBack)
            #expect(h.view.location == page)
            #expect(h.view.commands.isEmpty)
        }
        await h.close()
    }

    @Test(arguments: [false, true])
    func backgroundPlayResumesNativeAudioDuringFreeBrowse(readerUnavailable: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        await h.session.toggleFreeBrowse()
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        h.session.turnPageRight()
        _ = await h.session.ensureSynced()
        await h.session.pause()
        _ = await h.session.ensureSynced()
        #expect(h.session.isFreeBrowsing)
        #expect(h.session.isBrowsing)

        await h.session.handleSceneEnteredBackground()
        h.view.unavailable = readerUnavailable
        h.view.scripts.removeAll()
        await h.session.handlePlaybackCommand(.play)
        #expect(h.view.scripts.isEmpty)
        #expect(await h.factory.player.playing)
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s0")
        #expect(h.session.isFreeBrowsing)
        #expect(h.session.isBrowsing)

        h.view.unavailable = false
        let page = h.view.location
        await h.session.handleSceneBecameActive()
        #expect(h.view.location == page)
        #expect(h.session.canSnapBack)
        await h.close()
    }

    @Test func oldComplicationLayoutsKeepTheirAnnotationShortcut() throws {
        let saved = Data(#"["bookmarks","freeBrowseLock","none"]"#.utf8)
        let slots = try JSONDecoder().decode([PlayerComplication].self, from: saved)
        #expect(slots == [.bookmarks, .freeBrowseLock, .none])
        #expect(slots.first?.displayName == "Annotations")
        let newSlots: [PlayerComplication] = [.bookmarkToggle, .readerTheme, .keepAwake]
        #expect(
            try JSONDecoder().decode(
                [PlayerComplication].self,
                from: JSONEncoder().encode(newSlots),
            ) == newSlots
        )
    }

    @Test func acceptingServerProgressKeepsTheBrowsePosition() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        await h.session.toggleFreeBrowse()
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.session.turnPageRight()
        _ = await h.session.ensureSynced()
        #expect(h.session.canSnapBack)
        let remote = try #require(h.session.playback.accepted)
        let timestamp = Date().timeIntervalSince1970 * 1000 + 1000
        await h.session.applyIncomingPosition(IncomingServerPosition(locator: remote, timestamp: timestamp), accepted: true)
        #expect(h.session.playback.accepted == remote)
        #expect(h.session.playback.acceptedAt == timestamp)
        #expect(h.session.canSnapBack)
        #expect(h.session.isFreeBrowsing)
        #expect(h.session.currentReaderLocator == h.view.location.locator)
        await h.close()
    }

    @Test func newerNavigationCancelsToggleOffFromAnOldBrowseSnapshot() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        await h.session.toggleFreeBrowse()
        _ = await h.session.ensureSynced()
        await h.session.pause()
        _ = await h.session.ensureSynced()
        h.view.beforeSnapshot = { h.session.turnPageRight() }
        await h.session.toggleFreeBrowse()
        #expect(h.session.isFreeBrowsing)
        _ = await h.session.ensureSynced()
        #expect(await h.engine.getCurrentState()?.isPlaying == false)
        #expect(h.view.commands.contains { $0.kind == "right" })
        await h.close()
    }

    @Test func failedToggleOffCanRetryWithoutLosingItsDestination() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        await h.session.toggleFreeBrowse()
        _ = await h.session.ensureSynced()
        await h.session.pause()
        _ = await h.session.ensureSynced()
        h.view.playheadVisible = nil
        await h.session.toggleFreeBrowse()
        #expect(h.session.isFreeBrowsing)
        #expect(h.session.isBrowsing)
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        await h.session.toggleFreeBrowse()
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s1")
        #expect(!h.session.isFreeBrowsing)
        await h.close()
    }

    @Test func linkWaitsForTheSwipeToSettle() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        await h.session.toggleFreeBrowse()
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        _ = await h.session.ensureSynced()
        #expect(h.session.canSnapBack)

        let anchor = ReaderPlayhead(sectionIndex: 0, textId: "s0")
        h.view.navigationBlocked = true
        h.view.visibleIDs = nil
        h.session.navigation.snapshot = h.view.snapshot(anchor)
        #expect(h.session.canSnapBack)

        h.view.navigationBlocked = false
        h.session.navigation.snapshot = h.view.snapshot()
        #expect(h.session.canSnapBack)
        h.view.playheadVisible = nil
        h.session.navigation.snapshot = h.view.snapshot(anchor)
        #expect(h.session.canSnapBack)

        h.view.gesture = ReaderGesture(
            id: "swipe", active: true, moved: true, location: h.view.location
        )
        h.view.visibleIDs = ["s0"]
        h.view.playheadVisible = true
        h.session.navigation.snapshot = h.view.snapshot(anchor)
        #expect(h.session.canSnapBack)

        h.view.gesture = nil
        h.session.navigation.snapshot = h.view.snapshot(anchor)
        #expect(!h.session.canSnapBack)
        #expect(h.session.freeBrowseIndicatorActive)
        await h.close()
    }

    @Test func freeBrowseCanBeDisabledWithoutOfferingAnUnnecessaryJump() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        h.view.playheadVisible = true
        h.view.visibleIDs = ["s0"]
        try await h.session.play()
        _ = await h.session.ensureSynced()
        await h.session.toggleFreeBrowse()
        _ = await h.session.ensureSynced()
        #expect(h.session.isFreeBrowsing)
        #expect(!h.session.canSnapBack)
        await h.session.pause()
        _ = await h.session.ensureSynced()
        #expect(!h.session.canSnapBack)
        await h.session.toggleFreeBrowse()
        #expect(!h.session.isFreeBrowsing)
        await h.close()
    }

}
