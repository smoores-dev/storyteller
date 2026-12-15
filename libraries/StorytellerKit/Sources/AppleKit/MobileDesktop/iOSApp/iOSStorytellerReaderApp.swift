#if os(iOS)
import BackgroundTasks
import StorytellerAppleWidgets
import StorytellerKit
import SwiftUI
import UIKit

class StorytellerAppDelegate: NSObject, UIApplicationDelegate {
    static let progressSyncTaskIdentifier = "dev.smoores.storyteller.progresssync.refresh"

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil,
    ) -> Bool {
        BGTaskScheduler.shared.register(
            forTaskWithIdentifier: Self.progressSyncTaskIdentifier,
            using: DispatchQueue.main,
        ) { task in
            guard let refreshTask = task as? BGAppRefreshTask else {
                task.setTaskCompleted(success: false)
                return
            }
            Self.handleProgressSyncRefresh(refreshTask)
        }
        return true
    }

    private static func handleProgressSyncRefresh(_ task: BGAppRefreshTask) {
        debugLog("[StorytellerAppDelegate] Progress sync background refresh fired")
        let work = Task {
            guard await StorytellerRuntime.start() else {
                task.setTaskCompleted(success: false)
                return
            }
            _ = await ProgressSyncActor.shared.syncPendingQueue()
            await ProgressUploadManager.shared.enqueuePendingUploads()
            await Self.scheduleProgressSyncRefreshIfNeeded()
            task.setTaskCompleted(success: true)
        }
        task.expirationHandler = {
            debugLog("[StorytellerAppDelegate] Progress sync background refresh expired")
            work.cancel()
        }
    }

    static func scheduleProgressSyncRefreshIfNeeded() async {
        guard await StorytellerRuntime.start() else { return }
        let hasPending = await ProgressSyncActor.shared.getPendingProgressSyncs()
            .contains { !$0.syncedToStoryteller }
        guard hasPending else { return }

        let request = BGAppRefreshTaskRequest(identifier: progressSyncTaskIdentifier)
        request.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60)
        do {
            try BGTaskScheduler.shared.submit(request)
            debugLog("[StorytellerAppDelegate] Scheduled progress sync background refresh")
        } catch {
            debugLog(
                "[StorytellerAppDelegate] Failed to schedule progress sync refresh: \(error)"
            )
        }
    }

    func application(
        _ application: UIApplication,
        handleEventsForBackgroundURLSession identifier: String,
        completionHandler: @escaping () -> Void,
    ) {
        if identifier == "dev.smoores.storyteller.downloads" {
            nonisolated(unsafe) let handler = completionHandler
            Task {
                guard await StorytellerRuntime.start() else {
                    handler()
                    return
                }
                await DownloadManager.shared.handleBackgroundSessionEvents {
                    handler()
                }
            }
        } else if identifier == ProgressUploadManager.sessionIdentifier {
            nonisolated(unsafe) let handler = completionHandler
            Task {
                guard await StorytellerRuntime.start() else {
                    handler()
                    return
                }
                await ProgressUploadManager.shared.handleBackgroundSessionEvents {
                    handler()
                }
            }
        } else if identifier == "com.kyonifer.silveran.downloads"
            || identifier == "com.kyonifer.silveran.progressupload"
        {
            // Pre-rename Silveran sessions have no manager to reattach; starting the
            // runtime runs the handoff migration that cancels them so the system
            // stops relaunching the app for their events.
            nonisolated(unsafe) let handler = completionHandler
            Task {
                _ = await StorytellerRuntime.start()
                handler()
            }
        } else {
            completionHandler()
        }
    }

    func application(
        _ application: UIApplication,
        supportedInterfaceOrientationsFor window: UIWindow?,
    ) -> UIInterfaceOrientationMask {
        MainActor.assumeIsolated {
            OrientationLock.shared.lockedMask ?? OrientationLock.shared.defaultMask
        }
    }

    func applicationDidReceiveMemoryWarning(_ application: UIApplication) {
        let available = os_proc_available_memory()
        debugLog(
            "[StorytellerAppDelegate] Memory warning received - available: \(available / 1_048_576) MB"
        )
    }

    func applicationProtectedDataDidBecomeAvailable(_ application: UIApplication) {
        debugLog("[StorytellerAppDelegate] Protected data became available (device unlocked)")
    }

    func applicationProtectedDataWillBecomeUnavailable(_ application: UIApplication) {
        debugLog("[StorytellerAppDelegate] Protected data will become unavailable (device locking)")
    }
}

struct StorytellerReaderApp: App {
    @AppStorage(AppAppearance.key) private var appAppearance = AppAppearance.device
    @UIApplicationDelegateAdaptor(StorytellerAppDelegate.self) var appDelegate
    @State private var mediaViewModel: MediaViewModel
    private let startupTask: Task<Bool, Never>
    private let restorePrerequisitesTask: Task<Bool, Never>

    init() {
        StorytellerFontRegistration.registerBundledFonts()

        let vm = MediaViewModel()
        _mediaViewModel = State(initialValue: vm)

        // The fast, local-only work a restored book actually depends on: migrations and the web
        // resources the reader webview loads. Restoring blocks on this, not on the full startup, so
        // the slow network library refresh never sits on the restore critical path.
        let prerequisites = Task {
            let started = CFAbsoluteTimeGetCurrent()
            guard await StorytellerRuntime.start() else { return false }
            await vm.start()
            await AppleWatchActor.shared.activate()
            await ProgressUploadManager.shared.setBackstopScheduler {
                await StorytellerAppDelegate.scheduleProgressSyncRefreshIfNeeded()
            }
            do {
                let webResourcesURL = try KitResources.webResourcesDirectory()
                try await FilesystemActor.shared.copyWebResources(from: webResourcesURL)
            } catch {
                debugLog(
                    "[StorytellerReaderApp] Failed to copy web resources: \(error.localizedDescription)"
                )
            }
            debugLog(
                "[RestoreTrace][Startup] prerequisites deltaMs=\(String(format: "%.1f", (CFAbsoluteTimeGetCurrent() - started) * 1000))"
            )
            return true
        }
        restorePrerequisitesTask = prerequisites

        startupTask = Task {
            guard await prerequisites.value else { return false }

            if LastOpenBookStore.hasSavedRoute {
                debugLog(
                    "[StorytellerReaderApp] Skipping extracted EPUB cleanup because a last-open book route is pending"
                )
            } else {
                await FilesystemActor.shared.cleanupExtractedEpubDirectories()
            }
            return true
        }
    }

    var body: some Scene {
        WindowGroup("Library", id: "MyLibrary") {
            iOSRootView(restorePrerequisitesTask: restorePrerequisitesTask)
                .background(WindowAppearance(style: appAppearance.interfaceStyle))
                .environment(AppLaunchContext.environment)
                .environment(mediaViewModel)
                .onReceive(
                    NotificationCenter.default.publisher(
                        for: UIApplication.didEnterBackgroundNotification
                    )
                ) { _ in
                    handleDidEnterBackground()
                }
                .onReceive(
                    NotificationCenter.default.publisher(
                        for: UIApplication.didBecomeActiveNotification
                    )
                ) { _ in
                    handleDidBecomeActive()
                }
                .task {
                    if UIApplication.shared.applicationState == .active {
                        handleDidBecomeActive()
                    }
                }
        }
        .commands {
            CommandMenu("Go") {
                Button("Show Library") {
                    NotificationCenter.default.post(name: .storytellerShowLibrary, object: nil)
                }
                .keyboardShortcut("l", modifiers: .command)
                Button("Open Reader") {
                    NotificationCenter.default.post(name: .storytellerShowReader, object: nil)
                }
                .keyboardShortcut("r", modifiers: .command)
            }
        }
    }

    private func handleDidEnterBackground() {
        debugLog(
            "[StorytellerReaderApp] App entering background - posting resign notification"
        )
        DebugLogFile.shared.flush()
        NotificationCenter.default.post(name: .appWillResignActive, object: nil)
        Task {
            guard await StorytellerRuntime.start() else { return }
            await BookServiceActor.shared.setActive(false, source: .app)
        }

        var backgroundTask: UIBackgroundTaskIdentifier = .invalid
        backgroundTask = UIApplication.shared.beginBackgroundTask {
            if backgroundTask != .invalid {
                UIApplication.shared.endBackgroundTask(backgroundTask)
                backgroundTask = .invalid
            }
        }
        Task {
            guard await StorytellerRuntime.start() else {
                if backgroundTask != .invalid {
                    UIApplication.shared.endBackgroundTask(backgroundTask)
                    backgroundTask = .invalid
                }
                return
            }
            await ActiveReadingSession.shared.current?.handleSceneEnteredBackground()
            await mediaViewModel.publishWidgetSnapshot()
            await ProgressUploadManager.shared.enqueuePendingUploads()
            await StorytellerAppDelegate.scheduleProgressSyncRefreshIfNeeded()

            if backgroundTask != .invalid {
                UIApplication.shared.endBackgroundTask(backgroundTask)
                backgroundTask = .invalid
            }
        }
    }

    private func handleDidBecomeActive() {
        debugLog("[StorytellerReaderApp] App becoming active")
        Task {
            guard await StorytellerRuntime.start() else { return }
            await BookServiceActor.shared.setActive(true, source: .app)
            await ActiveReadingSession.shared.current?.handleSceneBecameActive()
        }
    }
}

private struct WindowAppearance: UIViewRepresentable {
    let style: UIUserInterfaceStyle

    final class Host: UIView {
        var style: UIUserInterfaceStyle = .unspecified {
            didSet { applyStyle() }
        }

        override func didMoveToWindow() {
            super.didMoveToWindow()
            applyStyle()
        }

        private func applyStyle() {
            guard let window, window.overrideUserInterfaceStyle != style else { return }
            window.overrideUserInterfaceStyle = style
        }
    }

    func makeUIView(context: Context) -> Host { Host() }

    func updateUIView(_ view: Host, context: Context) {
        view.style = style
    }
}

private struct iOSRootView: View {
    let restorePrerequisitesTask: Task<Bool, Never>
    @Environment(MediaViewModel.self) private var mediaViewModel
    @State private var restoreStartupFinished = false
    @State private var readaloudGeneratorData: ReadaloudGeneratorData?

    var body: some View {
        Group {
            if !restoreStartupFinished {
                ProgressView(LastOpenBookStore.hasSavedRoute ? "Loading book..." : "Loading...")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                iOSLibraryView()
            }
        }
        .libraryRefreshDemand(
            restoreStartupFinished && PlayerPresenter.shared.card == nil,
            model: mediaViewModel,
        )
        .onReceive(NotificationCenter.default.publisher(for: .storytellerCreateReadaloud)) {
            notification in
            guard AppLaunchContext.environment.readaloudAligner != nil else { return }
            readaloudGeneratorData = notification.object as? ReadaloudGeneratorData
        }
        .sheet(item: $readaloudGeneratorData) { data in
            NavigationStack {
                ReadaloudGeneratorView(initialData: data)
                    .environment(mediaViewModel)
                    .toolbar {
                        ToolbarItem(placement: .topBarTrailing) {
                            Button("Done") {
                                readaloudGeneratorData = nil
                            }
                        }
                    }
            }
        }
        .onOpenURL { url in
            handleOpenURL(url)
        }
        .task {
            let restoreStarted = CFAbsoluteTimeGetCurrent()
            guard await restorePrerequisitesTask.value else { return }
            let afterStartup = CFAbsoluteTimeGetCurrent()
            debugLog(
                "[RestoreTrace][Restore] awaitPrerequisites deltaMs=\(String(format: "%.1f", (afterStartup - restoreStarted) * 1000))"
            )
            if mediaViewModel.pendingOpenBookID == nil {
                if let bookData = await LastOpenBookStore.loadPlayerBookData(),
                    mediaViewModel.pendingOpenBookID == nil
                {
                    PlayerPresenter.shared.present(bookData)
                }
            }
            debugLog(
                "[RestoreTrace][Restore] loadPlayerBookData deltaMs=\(String(format: "%.1f", (CFAbsoluteTimeGetCurrent() - afterStartup) * 1000))"
            )
            restoreStartupFinished = true
        }
    }

    private func handleOpenURL(_ url: URL) {
        guard let bookID = StorytellerBookLink.bookID(from: url) else { return }
        mediaViewModel.pendingOpenBookID = bookID
    }
}
#endif
