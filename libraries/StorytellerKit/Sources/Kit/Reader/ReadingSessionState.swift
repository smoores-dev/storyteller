import Foundation
import Observation

public enum ReadingSyncResult: Sendable, Equatable {
    case synced
    case deferred(String)
    case failed(String)
}

@StorytellerUIActor
struct ReaderOperation {
    enum Purpose {
        case user(SyncReason)
        case projection
    }
    let id = UUID().uuidString
    var documentID: String?
    let target: ReaderTarget
    let purpose: Purpose
    let revision: UInt64
    var sent = false
}

@StorytellerUIActor
@Observable
final class ReadingNavigation {
    var nativeLocation: ReaderLocation?
    var snapshot: ReaderSnapshot? {
        didSet {
            location = snapshot?.location
            if snapshot == nil || snapshot?.documentID != settledSnapshot?.documentID {
                settledSnapshot = nil
            }
            if let snapshot, snapshot.ready, !snapshot.navigationBlocked,
                snapshot.gesture?.active != true, snapshot.location?.sectionIndex != nil,
                // Only requested snapshots measure the local audio playhead.
                snapshot.playhead?.visible != nil
            {
                settledSnapshot = snapshot
            }
        }
    }
    private(set) var settledSnapshot: ReaderSnapshot?
    // Viewport observers are notified when the snapshot's location changes.
    private(set) var location: ReaderLocation?
    var pending: ReaderOperation?
    var browseLocation: BookLocator?
    var freeBrowseExplicit = false
    var returnToPlayheadRequested = false
    var confirmed: (documentID: String, target: ReaderTarget)?
    var failedProjection: (documentID: String, sequence: UInt64, target: ReaderTarget, error: String)?
    var audioOperation: UInt64?
    var revision: UInt64 = 0
    var lastChapterRestart: Date?
    var foreground = true
    var syncTask: Task<ReadingSyncResult, Never>?
    var syncRequestID = UUID()
    var retryCount = 0
    var retry: Task<Void, Never>?
    var followTimer: Task<Void, Never>?
    var lastGesture: (documentID: String, id: String)?
    var paintSequence: UInt64 = 0
    var peer: (locator: BookLocator, expires: Date, rate: Double)?
}
