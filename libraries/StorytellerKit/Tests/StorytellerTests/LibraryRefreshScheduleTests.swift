import Foundation
import Testing

@testable import StorytellerAppleKit
@testable import StorytellerKit

@Test func catalogDemandStartsItsFetchBeforeTheSourceIsConnected() async throws {
    let source = ConnectingCatalogSource()
    let service = BookServiceActor(sources: [await source.sourceRecord: source])
    let owner = UUID()
    await service.setLibraryRefreshDemand(true, owner: owner)
    for _ in 0..<1_000 where await source.fetches == 0 {
        try await Task.sleep(for: .milliseconds(1))
    }
    #expect(await source.fetches == 1)
    #expect(await source.connectionStatus == .disconnected)
    await source.connect()
    await service.setLibraryRefreshDemand(false, owner: owner)
    #expect(await source.fetches == 1)
}

@Test func reusedStorytellerSourceReceivesItsCurrentName() async {
    var record = BookSourceRecord(
        id: "test",
        name: "Before",
        kind: .storyteller,
        capabilities: .storyteller,
    )
    let source = StorytellerActor(sourceRecord: record)
    record.name = "After"
    await source.updateSourceRecord(record)
    #expect(await source.sourceRecord == record)
}

@Test func catalogRefreshWaitsForDemandWithoutLosingItsDeadline() {
    let now = Date(timeIntervalSince1970: 1000)
    let first = UUID()
    let second = UUID()
    var schedule = LibraryRefreshSchedule()
    #expect(schedule.delay(interval: 300, now: now) == nil)
    schedule.owners.insert(first)
    #expect(schedule.delay(interval: 300, now: now) == 0)
    schedule.lastAttempt = now
    #expect(schedule.delay(interval: 300, now: now.addingTimeInterval(30)) == 270)
    schedule.owners.insert(second)
    schedule.owners.remove(first)
    #expect(schedule.delay(interval: 300, now: now.addingTimeInterval(30)) == 270)
    schedule.owners.remove(second)
    #expect(schedule.delay(interval: 300, now: now.addingTimeInterval(600)) == nil)
    schedule.owners.insert(first)
    #expect(schedule.delay(interval: 300, now: now.addingTimeInterval(600)) == 0)
    schedule.lastAttempt = now.addingTimeInterval(600)
    #expect(schedule.delay(interval: 300, now: now.addingTimeInterval(600)) == 300)
    #expect(schedule.delay(interval: -1, now: now.addingTimeInterval(600)) == nil)
    #expect(schedule.delay(interval: 60, now: now.addingTimeInterval(610)) == 50)
}

@Test @MainActor func stalledServerCannotOccupyDiskOrOtherServerCoverSlots() async {
    let pools = CoverLoadPools(networkLimit: 1)
    let slow = ConnectingCatalogSource()
    let stalled = Task {
        await pools.load(sourceID: "slow", cached: { nil }) {
            _ = await slow.fetchLibraryInformation()
            return "released"
        }
    }
    while await slow.fetches == 0 { await Task.yield() }

    var completed: [String] = []
    let probe = Task {
        if let hit = await pools.load(
            sourceID: "slow",
            cached: { "disk" },
            fetch: { "unexpected" },
        ) {
            completed.append(hit)
        }
        if let fetched = await pools.load(
            sourceID: "healthy",
            cached: { nil },
            fetch: { "network" },
        ) {
            completed.append(fetched)
        }
    }
    for _ in 0..<500 where completed.count < 2 {
        try? await Task.sleep(for: .milliseconds(2))
    }
    #expect(completed == ["disk", "network"])
    await slow.connect()
    _ = await stalled.value
    await probe.value
}

@Test func coverPrefetchAdvancesWhileAnotherServerStalls() async throws {
    let slow = ConnectingCatalogSource(id: "slow", behavior: .stall)
    let fast = ConnectingCatalogSource(id: "fast")
    await slow.connect()
    await fast.connect()
    let service = BookServiceActor(sources: [slow.sourceRecord: slow, fast.sourceRecord: fast])
    let cache = CoverCacheActor(service: service)
    for source in [slow, fast] {
        let id = BookID(sourceID: source.sourceRecord.id, uuid: UUID().uuidString)
        await cache.prioritizeFullCover(for: id, audio: false)
        for _ in 0..<500 where await source.coverRequests == 0 {
            try await Task.sleep(for: .milliseconds(2))
        }
        #expect(await source.coverRequests > 0)
    }
    await slow.connect()
}

@Test func offlineCoverSkipsSizeFallbackAndCanRetry() async {
    let source = ConnectingCatalogSource(id: "offline", behavior: .disconnect)
    await source.connect()
    let service = BookServiceActor(sources: [source.sourceRecord: source])
    let cache = CoverCacheActor(service: service)
    let book = BookID(sourceID: source.sourceRecord.id, uuid: UUID().uuidString)
    func load() async -> CoverLoadResponse {
        await cache.cover(
            for: book,
            audio: false,
            ask: .sized(width: 209, height: 320),
            version: nil,
            allowNetwork: true,
            policy: .cachedThenFetch,
        )
    }
    guard case .skippedOffline = await load() else {
        Issue.record("A connection error must not mark the cover missing")
        return
    }
    #expect(await source.coverRequests == 1)
    await source.connect()
    guard case .missing = await load() else {
        Issue.record("Expected a connected server to try the fallback sizes")
        return
    }
    #expect(await source.coverRequests == 4)
}

private actor ConnectingCatalogSource: BookSourceActor {
    enum CoverBehavior { case stall, disconnect, missing }
    let sourceRecord: BookSourceRecord
    var coverRequests = 0
    private var behavior: CoverBehavior

    init(id: String = "test", behavior: CoverBehavior = .missing) {
        sourceRecord = BookSourceRecord(
            id: id,
            name: "Test",
            kind: .storyteller,
            capabilities: .storyteller,
        )
        self.behavior = behavior
    }

    var connectionStatus: ConnectionStatus = .disconnected
    var fetches = 0
    private var continuation: CheckedContinuation<Void, Never>?

    func fetchLibraryInformation() async -> [BookMetadata]? {
        fetches += 1
        await withCheckedContinuation { continuation = $0 }
        return nil
    }

    func connect() {
        connectionStatus = .connected
        continuation?.resume()
        continuation = nil
    }

    func fetchCoverImage(
        for bookId: String,
        audio: Bool,
        width: Int?,
        height: Int?,
        version: String?,
        ifNoneMatch: String?,
        ifModifiedSince: String?,
    ) async -> BookCover? {
        coverRequests += 1
        let next = behavior
        behavior = .missing
        switch next {
            case .stall: await withCheckedContinuation { continuation = $0 }
            case .disconnect: connectionStatus = .error("Connection lost")
            case .missing: break
        }
        return nil
    }

    func sendProgressToServer(bookId: String, locator: BookLocator, timestamp: Double) -> HTTPResult
    {
        .noConnection
    }
    func fetchBookPosition(bookId: String) -> BookReadingPosition? { nil }
    func resolveLocalMedia(for bookID: String, category: LocalMediaCategory) -> ResolvedLocalMedia?
    { nil }
    func localAudioFiles(for bookID: String) -> [URL] { [] }
    func acceptBook(
        bookUUID: String,
        title: String,
        ebook: StorytellerUploadAsset?,
        audiobooks: [StorytellerUploadAsset],
        readaloud: StorytellerUploadAsset?,
        collectionUUID: String?,
        onProgress: (@Sendable (Double) -> Void)?,
    ) -> String? { nil }
    func deleteBook(_ bookID: String) -> Bool { false }
    func deleteAsset(_ bookID: String, category: LocalMediaCategory) -> DeleteAssetResult {
        .notSupported
    }
    func replaceAsset(
        _ asset: StorytellerUploadAsset,
        bookID: String,
        replaceMetadata: Bool,
        onProgress: (@Sendable (Double) -> Void)?,
    ) -> ReplaceAssetResult { .notSupported }
    func updateStatus(forBooks bookIDs: [String], toStatusNamed statusName: String) -> Bool {
        false
    }
    func packageAudiobook(for bookID: String) -> URL? { nil }
}
