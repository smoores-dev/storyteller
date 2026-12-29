#if os(iOS) || os(macOS)
import SwiftUI
import UniformTypeIdentifiers

#if os(macOS)
import AppKit
#else
import UIKit
#endif

#if os(macOS)
@MainActor
public final class SettingsTabRequest: ObservableObject {
    public static let shared = SettingsTabRequest()
    @Published public var requestedTab: Int? = nil
    private init() {}

    public func requestBookSources() {
        requestedTab = 3
    }
}
#endif

@MainActor
private class SettingsReloader: ObservableObject {
    @Published var trigger = 0
    private var observerID: UUID?

    init() {
        Task {
            observerID = await SettingsActor.shared.request_notify { @MainActor [weak self] in
                self?.trigger += 1
            }
        }
    }

    deinit {
        if let id = observerID {
            Task {
                await SettingsActor.shared.removeObserver(id: id)
            }
        }
    }
}

enum AppAppearance: String, CaseIterable {
    case light, dark, device

    static let key = "AppAppearance"

    #if os(iOS)
    var interfaceStyle: UIUserInterfaceStyle {
        switch self {
            case .light: .light
            case .dark: .dark
            case .device: .unspecified
        }
    }
    #else
    var appearance: NSAppearance? {
        switch self {
            case .light: NSAppearance(named: .aqua)
            case .dark: NSAppearance(named: .darkAqua)
            case .device: nil
        }
    }
    #endif

    var icon: Image {
        switch self {
            case .light: Image(systemName: "sun.max")
            case .dark: Image(systemName: "moon")
            case .device: Image("DeviceTheme")
        }
    }
}

public struct SettingsView: View {
    @State private var config = StorytellerGlobalConfig()
    @State private var saveError: String?
    @State private var showResetConfirmation = false
    @State private var persistTask: Task<Void, Never>?
    @State private var savedConfig: StorytellerGlobalConfig?
    @StateObject private var reloader = SettingsReloader()
    @State private var readerSettings = SettingsViewModel()
    @State private var editor: CustomizeCard?
    @AppStorage("SettingsSelectedTab") private var selectedTab = SettingsTab.accounts
    @AppStorage(AppAppearance.key) private var appAppearance = AppAppearance.device
    @AppStorage("ReaderKeepAwake") private var keepAwake = true
    #if os(macOS)
    @Environment(\.openWindow) private var openWindow
    #else
    @Environment(\.dismiss) private var dismiss
    @State private var openAccounts = false

    private var activeTab: SettingsTab { openAccounts ? .accounts : selectedTab }

    init(openAccounts: Bool) {
        _openAccounts = State(initialValue: openAccounts)
    }
    #endif

    public init() {}

    public var body: some View {
        ZStack {
            settingsContent
                .opacity(savedConfig != nil ? 1 : 0.5)

            if savedConfig == nil {
                ProgressView()
                    .controlSize(.large)
            }
        }
        .sheet(item: $editor) { card in
            CustomizeCardView(card: card, settingsVM: readerSettings, hasAudioNarration: true)
        }
        .task(reloadConfig)
        .onChange(of: config) { _, newValue in persistConfig(newValue: newValue) }
        .onChange(of: reloader.trigger) { _, _ in
            Task { await reloadConfig() }
        }
        #if os(macOS)
        .onReceive(SettingsTabRequest.shared.$requestedTab) { newValue in
            if let tab = newValue {
                switch tab {
                    case 3:
                        selectedTab = .accounts
                    default:
                        break
                }
                DispatchQueue.main.async {
                    SettingsTabRequest.shared.requestedTab = nil
                }
            }
        }
        #endif
        .alert(
            "Unable to Save Settings",
            isPresented: Binding(
                get: { saveError != nil },
                set: { if !$0 { saveError = nil } },
            ),
        ) {
            Button("OK", role: .cancel) { saveError = nil }
        } message: {
            Text(saveError ?? "")
        }
        .alert(
            "Reset All Settings to Default?",
            isPresented: $showResetConfirmation,
        ) {
            Button("Cancel", role: .cancel) {}
            Button("Reset All", role: .destructive) {
                resetAllSettings()
            }
        } message: {
            Text(
                "This will reset all settings across all tabs to their default values. This action cannot be undone."
            )
        }
        .tint(accentColor)
    }

    @ViewBuilder
    private var settingsContent: some View {
        #if os(macOS)
        VStack(spacing: 0) {
            TabView(selection: $selectedTab) {
                ForEach(SettingsTab.allCases, id: \.self) { tab in
                    page(tab)
                        .tabItem {
                            Label {
                                Text(tab.rawValue)
                            } icon: {
                                tab.icon
                            }
                        }
                        .tag(tab)
                }
            }
            Divider()
            HStack {
                Spacer()
                Button("Reset All to Default", systemImage: "arrow.counterclockwise") {
                    showResetConfirmation = true
                }
                .controlSize(.small)
            }
            .padding(12)
        }
        .frame(width: 760, height: 600)
        #else
        NavigationStack {
            VStack(spacing: 0) {
                ViewThatFits(in: .horizontal) {
                    tabButtons
                    ScrollView(.horizontal, showsIndicators: false) { tabButtons }
                }
                .padding(.horizontal, 12)
                Divider()
                page(activeTab)
                    .id(activeTab)
            }
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
        }
        #endif
    }

    #if os(iOS)
    private var tabButtons: some View {
        HStack(spacing: 6) {
            ForEach(SettingsTab.allCases, id: \.self) { tab in
                Button {
                    openAccounts = false
                    selectedTab = tab
                } label: {
                    VStack(spacing: 4) {
                        tab.icon.frame(height: 22)
                        Text(tab.rawValue).font(.caption).fixedSize()
                    }
                    .frame(maxWidth: .infinity, minHeight: 52)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .foregroundStyle(activeTab == tab ? accentColor : Color.secondary)
                .accessibilityAddTraits(activeTab == tab ? .isSelected : [])
            }
        }
    }
    #endif

    private func reloadConfig() async {
        let loaded = await SettingsActor.shared.config
        guard persistTask == nil else { return }
        savedConfig = loaded
        config = loaded
    }

    private func persistConfig(newValue: StorytellerGlobalConfig) {
        guard savedConfig != nil, newValue != savedConfig || persistTask != nil else { return }
        persistTask?.cancel()
        persistTask = Task {
            try? await Task.sleep(for: .milliseconds(300))
            guard !Task.isCancelled else { return }
            defer { if !Task.isCancelled { persistTask = nil } }
            guard newValue != savedConfig else { return }

            do {
                try await SettingsActor.shared.updateConfig(
                    automaticRewindEnabled: newValue.playback.automaticRewindEnabled,
                    automaticRewindAfterInterruption: newValue.playback
                        .automaticRewindAfterInterruption,
                    automaticRewindAfterBreak: newValue.playback.automaticRewindAfterBreak,
                    progressSyncIntervalSeconds: newValue.sync.progressSyncIntervalSeconds,
                    metadataRefreshIntervalSeconds: newValue.sync.metadataRefreshIntervalSeconds,
                    autoSyncToNewerServerPosition: newValue.sync.autoSyncToNewerServerPosition,
                    tapToPlayPreferredPlayer: newValue.library.tapToPlayPreferredPlayer,
                    preferAudioOverEbook: newValue.library.preferAudioOverEbook,
                    accentColorHex: newValue.library.accentColorHex,
                    colorMode: newValue.library.colorMode,
                    colorIntensity: newValue.library.colorIntensity,
                    doubleCoverAlignment: newValue.library.doubleCoverAlignment,
                    experimentalSettings: newValue.library.experimentalSettings,
                    progressBadgeBackground: newValue.library.progressBadgeBackground,
                    tabBarSlot1: newValue.library.tabBarSlot1,
                    tabBarSlot2: newValue.library.tabBarSlot2,
                )
                savedConfig = newValue
            } catch {
                await MainActor.run {
                    saveError = error.localizedDescription
                }
            }
        }
    }

    private func resetAllSettings() {
        persistTask?.cancel()
        persistTask = nil
        Task {
            do {
                try await SettingsActor.shared.resetConfig()
                keepAwake = true
                appAppearance = .device
                await reloadConfig()
            } catch {
                saveError = error.localizedDescription
            }
        }
    }
}

private enum SettingsTab: String, CaseIterable {
    case accounts = "Accounts"
    case general = "General"
    case appearance = "Appearance"
    case books = "Books"
    case player = "Player"

    @ViewBuilder var icon: some View {
        switch self {
            case .accounts: Image(systemName: "person")
            case .general: Image(systemName: "slider.horizontal.3")
            case .appearance: Image(systemName: "paintpalette")
            case .books: Image(systemName: "books.vertical")
            case .player:
                Image("readalongLight")
                    .renderingMode(.template)
                    .resizable()
                    .scaledToFit()
                    .frame(width: 23, height: 21)
        }
    }
}

extension SettingsView {
    private var settingsTitle: String {
        #if os(macOS)
        "Accounts"
        #else
        "Settings"
        #endif
    }

    @ViewBuilder
    private func page(_ tab: SettingsTab) -> some View {
        if tab == .accounts {
            StorytellerServerSettingsView(title: settingsTitle)
        } else {
            Form {
                switch tab {
                    case .general: general
                    case .appearance: appearance
                    case .books: books
                    case .player:
                        Section {
                            Toggle("Keep Awake", isOn: $keepAwake)
                        } footer: {
                            Text(
                                "Keep the screen awake while reading. You can also change this with the Keep Awake complication."
                            )
                        }
                        Section("Playback") {
                            AutomaticRewindFields(playback: $config.playback)
                        }
                        Section("Customize") {
                            LazyVGrid(columns: shortcutColumns, spacing: 10) {
                                ForEach(CustomizeCard.allCases) { card in
                                    Button {
                                        editor = card
                                    } label: {
                                        #if os(iOS)
                                        VStack(spacing: 5) {
                                            Image(systemName: card.icon)
                                            Text(card.title).font(.subheadline)
                                        }
                                        .frame(maxWidth: .infinity, minHeight: 48)
                                        #else
                                        Label(card.title, systemImage: card.icon)
                                            .frame(maxWidth: .infinity, minHeight: 36)
                                        #endif
                                    }
                                    .buttonStyle(.bordered)
                                }
                            }
                            .disabled(!readerSettings.isLoaded)
                            .padding(.vertical, 4)
                        }
                    case .accounts: EmptyView()
                }
            }
            .formStyle(.grouped)
        }
    }

    private var shortcutColumns: [GridItem] {
        #if os(macOS)
        Array(repeating: GridItem(.flexible()), count: 3)
        #else
        [GridItem(.adaptive(minimum: 136))]
        #endif
    }

    @ViewBuilder private var general: some View {
        GeneralSettingsFields(sync: $config.sync)
        Section {
            #if os(macOS)
            Button("Debug Log", systemImage: "doc.text") { openWindow(id: "DebugLog") }
            #else
            NavigationLink {
                IOSDebugLogView()
            } label: {
                Label("Debug Log", systemImage: "doc.text")
            }
            #endif
        }
        Section("Experimental") {
            Toggle("Enable Experimental Settings", isOn: $config.library.experimentalSettings)
            if config.library.experimentalSettings {
                Toggle("Progress Badge Backdrop", isOn: $config.library.progressBadgeBackground)
            }
        }
    }

    @ViewBuilder private var books: some View {
        Section {
            #if os(macOS)
            Toggle("Double-Click to Play", isOn: $config.library.tapToPlayPreferredPlayer)
            #else
            Toggle("Tap Cover to Play", isOn: $config.library.tapToPlayPreferredPlayer)
            #endif
            if config.library.tapToPlayPreferredPlayer {
                Picker(
                    "When Both Available",
                    selection: $config.library.preferAudioOverEbook,
                ) {
                    Text("Prefer Ebook").tag(false)
                    Text("Prefer Audiobook").tag(true)
                }
            }
        } header: {
            #if os(macOS)
            Text("Double-Click Behavior")
            #else
            Text("Cover Tap Behavior")
            #endif
        } footer: {
            #if os(macOS)
            Text(
                "When enabled, double-clicking opens downloaded books in the preferred player. Readaloud takes priority. Right-click for book details."
            )
            #else
            if config.library.tapToPlayPreferredPlayer {
                Text(
                    "Tapping a book cover opens the preferred player if media is downloaded. Readaloud always takes priority. Long press to access book details via context menu."
                )
            } else {
                Text(
                    "When enabled, tapping a book cover opens the preferred player instead of book details."
                )
            }
            #endif
        }
        #if os(iOS)
        LiveReadingSyncSettingsSections()
        #else
        Section { MacLiveReadingSyncSettings() }
        #endif
    }

    private var accentColor: Color {
        Color(hex: config.library.accentColorHex) ?? .storytellerOrange
    }

    @ViewBuilder private var appearance: some View {
        Section("App Theme") {
            HStack(spacing: 8) {
                ForEach(AppAppearance.allCases, id: \.self) { choice in
                    let selected = choice == appAppearance
                    Button {
                        appAppearance = choice
                    } label: {
                        VStack(spacing: 6) {
                            choice.icon.font(.title2).frame(height: 24)
                            Text(choice.rawValue.capitalized)
                                .font(.subheadline)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 10)
                        .background(
                            selected ? accentColor.opacity(0.12) : Color.secondary.opacity(0.08)
                        )
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                        .overlay {
                            if selected {
                                RoundedRectangle(cornerRadius: 10).stroke(
                                    accentColor,
                                    lineWidth: 2,
                                )
                            }
                        }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
        }

        #if os(iOS)
        Section("Tab Bar") {
            Picker("First Tab", selection: $config.library.tabBarSlot1) {
                ForEach(ConfigurableTab.allCases) { tab in
                    Text(tab.label).tag(tab.rawValue)
                }
            }
            Picker("Second Tab", selection: $config.library.tabBarSlot2) {
                ForEach(ConfigurableTab.allCases) { tab in
                    Text(tab.label).tag(tab.rawValue)
                }
            }
        }
        #endif
        Section("Grid Display") {
            Toggle(
                "Tilt Covers When Not Synced",
                isOn: Binding(
                    get: { config.library.doubleCoverAlignment != "straight" },
                    set: {
                        config.library.doubleCoverAlignment = $0 ? "auto" : "straight"
                    },
                ),
            )
        }
        Section {
            HStack(spacing: 18) {
                ColorPicker(
                    "Accent Color",
                    selection: Binding(
                        get: { accentColor },
                        set: {
                            if let hex = $0.hexString() { config.library.accentColorHex = hex }
                        },
                    ),
                    supportsOpacity: false,
                )
                #if os(macOS)
                Button("System") {
                    if let hex = Color(nsColor: NSColor.controlAccentColor).hexString() {
                        config.library.accentColorHex = hex
                    }
                }
                #endif
                Button("Reset") { config.library.accentColorHex = kDefaultAccentColorHex }
                    .buttonStyle(.borderless)
            }
        }
        Section {
            Picker("Color Level", selection: $config.library.colorMode) {
                Text("Full").tag("full")
                Text("Medium").tag("medium")
                Text("Minimal").tag("minimal")
            }
            .pickerStyle(.segmented)
            VStack(alignment: .leading, spacing: 4) {
                Text(
                    "Color Intensity: \(Int((config.library.colorIntensity * 100).rounded()))%"
                )
                Slider(value: $config.library.colorIntensity, in: 0...1, step: 0.05)
                    .disabled(config.library.colorMode == "minimal")
            }
            ColorfulnessPreview(
                mode: CoverColorMode(rawValue: config.library.colorMode) ?? .full,
                intensity: config.library.colorIntensity,
            )
        } header: {
            Text("Colorfulness")
        }
    }
}

private struct ColorfulnessPreview: View {
    let mode: CoverColorMode
    let intensity: Double
    @Environment(\.colorScheme) private var colorScheme

    var body: some View {
        let ink = CoverRGB8(red: 106, green: 66, blue: 224)
        let cover = Color(
            red: Double(ink.red) / 255,
            green: Double(ink.green) / 255,
            blue: Double(ink.blue) / 255,
        )
        let palette = CoverPaletteAdjustment.adjustedValues(
            surfaceHSB: CoverColorAverager.surfaceHSB(primary: ink),
            mode: mode,
            intensity: intensity,
        )
        let dark = colorScheme == .dark
        let surface = CoverDerivedPalette.color(dark ? palette.surface : palette.lightSurface)
        let accent = CoverDerivedPalette.color(dark ? palette.brightAccent : palette.deepAccent)
        VStack(spacing: 8) {
            ZStack {
                RoundedRectangle(cornerRadius: 4)
                    .fill(cover)
                    .brightness(-0.1)
                    .frame(width: 100, height: 100)
                    .offset(x: 12)
                RoundedRectangle(cornerRadius: 4)
                    .fill(cover.gradient)
                    .frame(width: 96, height: 144)
                    .shadow(color: .black.opacity(0.25), radius: 3, y: 2)
                    .offset(x: -13)
            }
            .frame(width: 138, height: 168)
            .background(surface)
            .overlay(alignment: .topTrailing) {
                Image("readalong")
                    .renderingMode(.template)
                    .resizable()
                    .scaledToFit()
                    .foregroundStyle(accent)
                    .frame(width: 22, height: 22)
                    .padding(6)
            }
            .overlay(alignment: .bottom) {
                MediaProgressBar(progress: 0.4, backgroundOpacity: 0.2)
                    .tint(accent)
                    .frame(height: 5)
            }
            .clipShape(RoundedRectangle(cornerRadius: 13))
            .accessibilityHidden(true)
            Text("Book Title").font(.headline)
        }
        .padding(.vertical, 6)
        .frame(maxWidth: .infinity)
    }
}

#if os(iOS)
private struct IOSDebugLogView: View {
    @State private var logLines: [String] = []
    @State private var messageCount: Int = 0
    @State private var verbose = DebugLogBuffer.shared.isVerbose
    @State private var export: DebugLogExport?
    @State private var fileSizeText = ""

    var body: some View {
        List {
            Section {
                Toggle("Verbose logging", isOn: $verbose)
                    .onChange(of: verbose) { _, newValue in
                        DebugLogBuffer.shared.setVerbose(newValue)
                    }
            } footer: {
                Text(
                    "Includes high-volume performance diagnostics. Turn this on, reproduce the issue, then share the log."
                )
            }

            Section {
                Button {
                    export = DebugLogFile.shared.exportCombined().map(DebugLogExport.init)
                } label: {
                    Label("Share Full Log\(fileSizeText)", systemImage: "square.and.arrow.up")
                }
            } footer: {
                Text(
                    "The list below holds only the most recent messages. The full log keeps a much longer history on disk."
                )
            }

            Section {
                ForEach(logLines.indices, id: \.self) { index in
                    Text(logLines[index])
                        .font(.system(.caption, design: .monospaced))
                        .textSelection(.enabled)
                }
            } header: {
                Text("\(messageCount) messages")
            }
        }
        .navigationTitle("Debug Log")
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button {
                    UIPasteboard.general.string = logLines.joined(separator: "\n")
                } label: {
                    Image(systemName: "doc.on.doc")
                }
                Button {
                    DebugLogBuffer.shared.clear()
                    loadMessages()
                } label: {
                    Image(systemName: "trash")
                }
                Button {
                    loadMessages()
                } label: {
                    Image(systemName: "arrow.clockwise")
                }
            }
        }
        .sheet(item: $export) { export in
            ShareSheet(url: export.url)
        }
        .onAppear {
            loadMessages()
        }
    }

    private func loadMessages() {
        let messages = DebugLogBuffer.shared.getMessages()
        messageCount = messages.count
        logLines = messages
        let bytes = DebugLogFile.shared.totalBytes()
        fileSizeText =
            bytes > 0
            ? " (\(ByteCountFormatter.string(fromByteCount: Int64(bytes), countStyle: .file)))"
            : ""
    }
}

private struct DebugLogExport: Identifiable {
    let url: URL
    var id: String { url.absoluteString }
}

private struct ShareSheet: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: [url], applicationActivities: nil)
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}
#endif

private struct AutomaticRewindFields: View {
    @Binding var playback: StorytellerGlobalConfig.Playback

    var body: some View {
        Toggle("Automatic Rewind", isOn: $playback.automaticRewindEnabled)
        if playback.automaticRewindEnabled {
            timing("After Interruption", $playback.automaticRewindAfterInterruption)
            timing("After Long Break", $playback.automaticRewindAfterBreak)
            Text("Pauses longer than five minutes count as long breaks.")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
    }

    private func timing(_ label: String, _ seconds: Binding<Double>) -> some View {
        VStack(alignment: .leading) {
            Text("\(label): \(Int(seconds.wrappedValue.rounded()))s")
            Slider(value: seconds, in: 0...30, step: 1)
                .accessibilityLabel(label)
        }
    }
}

private struct GeneralSettingsFields: View {
    @Binding var sync: StorytellerGlobalConfig.Sync
    private let syncIntervals: [Double] = [10, 30, 60, 120, 300, 600, 1800, 3600, 7200, 14400, -1]

    var body: some View {
        Section {
            interval("Progress Sync Interval", $sync.progressSyncIntervalSeconds)
            interval("Metadata Refresh Interval", $sync.metadataRefreshIntervalSeconds)
            Toggle("Auto-navigate to server position", isOn: $sync.autoSyncToNewerServerPosition)
        } header: {
            Text("Sync")
        } footer: {
            Text(
                "When the server has a newer reading position from another device, automatically jump to that position."
            )
        }
    }

    private func interval(_ title: String, _ value: Binding<Double>) -> some View {
        Picker(title, selection: value) {
            ForEach(syncIntervals, id: \.self) { interval in
                Text(formatInterval(interval)).tag(interval)
            }
        }
        .pickerStyle(.menu)
    }

    private func formatInterval(_ seconds: Double) -> String {
        if seconds < 0 {
            return "Never"
        }
        let s = Int(seconds)
        if s < 60 {
            return "\(s) seconds"
        } else if s < 3600 {
            let m = s / 60
            return "\(m) minute\(m == 1 ? "" : "s")"
        } else {
            let h = s / 3600
            return "\(h) hour\(h == 1 ? "" : "s")"
        }
    }
}

extension Color {
    init?(hex: String) {
        let cleaned = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        guard cleaned.count == 6 else { return nil }

        var value: UInt64 = 0
        guard Scanner(string: cleaned).scanHexInt64(&value) else { return nil }

        let r = Double((value >> 16) & 0xFF) / 255.0
        let g = Double((value >> 8) & 0xFF) / 255.0
        let b = Double(value & 0xFF) / 255.0

        self = Color(red: r, green: g, blue: b)
    }

    #if os(macOS)
    func hexString() -> String? {
        let nsColor = NSColor(self)
        if let converted = nsColor.usingColorSpace(.sRGB) {
            let r = Int(round(converted.redComponent * 255))
            let g = Int(round(converted.greenComponent * 255))
            let b = Int(round(converted.blueComponent * 255))
            return String(format: "#%02X%02X%02X", r, g, b)
        }
        if let converted = nsColor.usingColorSpace(.deviceRGB) {
            let r = Int(round(converted.redComponent * 255))
            let g = Int(round(converted.greenComponent * 255))
            let b = Int(round(converted.blueComponent * 255))
            return String(format: "#%02X%02X%02X", r, g, b)
        }
        var r: CGFloat = 0
        var g: CGFloat = 0
        var b: CGFloat = 0
        var a: CGFloat = 0
        nsColor.getRed(&r, green: &g, blue: &b, alpha: &a)
        return String(format: "#%02X%02X%02X", Int(r * 255), Int(g * 255), Int(b * 255))
    }
    #else
    func hexString() -> String? {
        let uiColor = UIColor(self)
        guard
            let converted = uiColor.cgColor.converted(
                to: CGColorSpace(name: CGColorSpace.sRGB)!,
                intent: .defaultIntent,
                options: nil,
            ),
            let components = converted.components
        else {
            return nil
        }
        let r = components.count > 0 ? components[0] : 0
        let g = components.count > 1 ? components[1] : 0
        let b = components.count > 2 ? components[2] : 0
        return String(
            format: "#%02X%02X%02X",
            Int(round(r * 255)),
            Int(round(g * 255)),
            Int(round(b * 255)),
        )
    }
    #endif
}

#endif
