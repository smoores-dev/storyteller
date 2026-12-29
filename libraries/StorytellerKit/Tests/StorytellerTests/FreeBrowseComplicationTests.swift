import Foundation
import Testing

@testable import StorytellerKit

@StorytellerUIActor
@Suite("Free browse complications")
struct FreeBrowseComplicationTests {
    @Test func pausedNavigationSavesReadingPositionAndCanReturnToAudio() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.engine.seek(to: 3)
        await h.session.acceptAudioPosition()
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        h.session.turnPageRight()
        #expect(await h.session.ensureSynced() == .synced)
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s1")
        #expect(h.session.canSnapBack)
        #expect(!(await h.progress.writes.isEmpty))
        await h.session.returnToPlayhead()
        #expect(await h.factory.player.currentTime == 3)
        #expect(!h.session.canSnapBack)
        #expect(await h.engine.getCurrentState()?.isPlaying == false)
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
        #expect(!h.session.isFreeBrowsing)
        #expect(!h.session.canSnapBack)
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s1")
        await h.close()
    }

    @Test func scrollingWhilePlayingStartsTemporaryBrowse() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        var location = h.view.location
        location.flow = "scrolled"
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.userGesture(at: location)
        _ = await h.session.ensureSynced()
        #expect(h.session.navigation.freeBrowseFromScroll)
        #expect(!h.session.navigation.freeBrowseExplicit)
        #expect(h.session.navigation.freeBrowseCooldown != nil)
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s0")
        await h.session.returnToPlayhead()
        #expect(!h.session.isFreeBrowsing)
        await h.close()
    }

    @Test func scrollingBackToThePausedPlayheadReleasesTheBrowsePosition() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        var location = h.view.location
        location.flow = "scrolled"
        location.cfi = "away"
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.userGesture(at: location)
        _ = await h.session.ensureSynced()
        await h.session.pause()
        _ = await h.session.ensureSynced()
        #expect(h.session.isBrowsing)

        let seeks = await h.factory.player.seeks.count
        location.cfi = "back-at-playhead"
        h.view.playheadVisible = true
        h.view.visibleIDs = ["s0"]
        h.view.userGesture(at: location)
        #expect(await h.session.ensureSynced() == .synced)
        // The next pass must keep the accepted viewport instead of restoring the old CFI.
        #expect(await h.session.ensureSynced() == .synced)
        #expect(!h.session.isFreeBrowsing)
        #expect(!h.session.isBrowsing)
        #expect(h.view.location.cfi == location.cfi)
        #expect(await h.factory.player.seeks.count == seeks)
        await h.close()
    }

    @Test func playClearsRememberedAudioPosition() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        h.session.turnPageRight()
        _ = await h.session.ensureSynced()
        #expect(h.session.canSnapBack)
        try await h.session.play()
        #expect(!h.session.canSnapBack)
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s1")
        await h.close()
    }
    @Test func pausingDuringBrowseThenPlayingStartsAtVisiblePage() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        await h.session.toggleFreeBrowse()
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        h.session.turnPageRight()
        _ = await h.session.ensureSynced()
        await h.session.pause()
        try await h.session.play()
        #expect(!h.session.isFreeBrowsing)
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s1")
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
        #expect(!h.session.isFreeBrowsing)
        #expect(!h.session.isBrowsing)

        h.view.unavailable = false
        await h.session.handleSceneBecameActive()
        #expect(h.view.commands.last?.textId == "s0")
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

    @Test func pausedBrowsingAfterFreeBrowseSavesTheNewReadingPosition() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        await h.session.toggleFreeBrowse()
        await h.session.pause()
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        h.session.turnPageRight()
        _ = await h.session.ensureSynced()
        #expect(h.session.playback.accepted?.locations?.fragments == ["s1"])
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s1")
        #expect(!h.session.isFreeBrowsing)
        #expect(h.session.canSnapBack)
        await h.close()
    }

    @Test func pauseCancelsScrollSnapbackTimer() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        var location = h.view.location
        location.flow = "scrolled"
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.userGesture(at: location)
        _ = await h.session.ensureSynced()
        #expect(h.session.navigation.freeBrowseCooldown != nil)
        await h.session.pause()
        #expect(h.session.navigation.freeBrowseCooldown == nil)
        #expect(h.session.isBrowsing)
        await h.close()
    }

    @Test func acceptingServerProgressDiscardsOldSnapbackState() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        h.session.turnPageRight()
        _ = await h.session.ensureSynced()
        #expect(h.session.canSnapBack)
        let remote = try #require(h.session.playback.accepted)
        let timestamp = Date().timeIntervalSince1970 * 1000 + 1000
        await h.session.applyIncomingPosition(
            IncomingServerPosition(locator: remote, timestamp: timestamp),
            accepted: true,
        )
        #expect(h.session.playback.accepted == remote)
        #expect(h.session.playback.acceptedAt == timestamp)
        #expect(!h.session.canSnapBack)
        #expect(h.session.navigation.lastPlayedLocator == nil)
        await h.close()
    }

    @Test func newerNavigationCancelsPlayFromAnOldBrowseSnapshot() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        await h.session.toggleFreeBrowse()
        _ = await h.session.ensureSynced()
        await h.session.pause()
        _ = await h.session.ensureSynced()
        h.view.beforeSnapshot = { h.session.turnPageRight() }
        var cancelled = false
        do { try await h.session.play() } catch is CancellationError { cancelled = true }
        #expect(cancelled)
        _ = await h.session.ensureSynced()
        #expect(await h.engine.getCurrentState()?.isPlaying == false)
        #expect(h.view.commands.contains { $0.kind == "right" })
        await h.close()
    }

    @Test func failedBrowseResumeCanRetryWithoutLosingItsDestination() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        await h.session.toggleFreeBrowse()
        _ = await h.session.ensureSynced()
        await h.session.pause()
        _ = await h.session.ensureSynced()
        h.view.playheadVisible = nil
        var rejected = false
        do { try await h.session.play() } catch { rejected = true }
        #expect(rejected)
        #expect(h.session.isFreeBrowsing)
        #expect(h.session.isBrowsing)
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        try await h.session.play()
        #expect(await h.engine.getBackgroundSyncData()?.fragment == "s1")
        #expect(!h.session.isFreeBrowsing)
        await h.close()
    }

    @Test func repeatedPauseDoesNotReplaceTheLastPlayedPosition() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        await h.session.pause()
        let saved = h.session.navigation.lastPlayedLocator
        h.view.playheadVisible = false
        h.view.visibleIDs = ["s1"]
        h.view.fullyVisibleIDs = ["s1"]
        h.session.turnPageRight()
        _ = await h.session.ensureSynced()
        await h.session.pause()
        #expect(h.session.navigation.lastPlayedLocator == saved)
        #expect(h.session.canSnapBack)
        await h.close()
    }

    @Test func pauseTimingDifferencesOnTheSamePageDoNotOfferSnapback() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        try await h.session.play()
        try await h.engine.seek(to: 3)
        await h.session.pause()
        try await h.engine.seek(to: 3.01)
        await h.session.acceptAudioPosition()
        h.view.playheadVisible = true
        h.view.visibleIDs = ["s0"]
        _ = await h.session.ensureSynced()
        #expect(h.session.navigation.lastPlayedLocator != h.session.playback.accepted)
        #expect(!h.session.canSnapBack)
        await h.close()
    }

    @Test(arguments: [false, true])
    func snapbackDependsOnWhetherTheSavedSentenceIsVisible(savedVisible: Bool) async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        await h.session.pause()
        try await h.engine.seek(to: 11)
        await h.session.acceptAudioPosition()
        h.view.playheadVisible = true
        h.view.visibleIDs = savedVisible ? ["s0", "s1"] : ["s1"]
        _ = await h.session.ensureSynced()
        #expect(h.session.canSnapBack == !savedVisible)
        await h.close()
    }

    @Test func indicatorWaitsForTheSwipeToSettle() async throws {
        let h = try await ProtocolTestSession.make(audio: true)
        await h.session.pause()
        try await h.engine.seek(to: 11)
        await h.session.acceptAudioPosition()
        h.view.playheadVisible = true
        h.view.visibleIDs = ["s1"]
        _ = await h.session.ensureSynced()
        #expect(h.session.freeBrowseIndicatorActive)

        h.view.navigationBlocked = true
        h.view.visibleIDs = nil
        h.session.navigation.snapshot = h.view.snapshot()
        #expect(!h.session.canSnapBack)
        #expect(h.session.freeBrowseIndicatorActive)

        h.view.navigationBlocked = false
        h.session.navigation.snapshot = h.view.snapshot()
        #expect(h.session.freeBrowseIndicatorActive)

        h.view.gesture = ReaderGesture(
            id: "swipe",
            active: true,
            moved: true,
            location: h.view.location,
        )
        h.view.visibleIDs = ["s0"]
        h.session.navigation.snapshot = h.view.snapshot()
        #expect(h.session.freeBrowseIndicatorActive)

        h.view.gesture = nil
        h.session.navigation.snapshot = h.view.snapshot()
        #expect(!h.session.freeBrowseIndicatorActive)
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
