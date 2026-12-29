#if os(iOS) || os(macOS)
import SwiftUI

enum CustomizeCard: String, Identifiable, CaseIterable {
    case textLayout
    case readaloud
    case theme
    case menuBar
    #if os(iOS)
    case miniplayer
    #endif
    case dock
    case fullPlayer

    var id: String { rawValue }

    var title: String {
        switch self {
            case .textLayout: "Text & Layout"
            case .readaloud: "Readaloud"
            case .theme: "Theme"
            case .menuBar: "Menu Bar"
            #if os(iOS)
            case .miniplayer: "Miniplayer"
            #endif
            case .dock: "Dock"
            case .fullPlayer: "Full Player"
        }
    }

    var icon: String {
        switch self {
            case .textLayout: "textformat.size"
            case .readaloud: "highlighter"
            case .theme: "paintpalette"
            case .menuBar: "rectangle.tophalf.inset.filled"
            #if os(iOS)
            case .miniplayer: "play.rectangle"
            #endif
            case .dock: "rectangle.bottomhalf.inset.filled"
            case .fullPlayer: "play.square.stack"
        }
    }
}

struct ProgressIndicatorLine: View {
    let progress: Double
    let thickness: Double

    var body: some View {
        GeometryReader { geometry in
            Rectangle()
                .fill(Color.gray.opacity(0.65))
                .frame(width: geometry.size.width * min(max(progress, 0), 1))
        }
        .frame(height: thickness)
        .allowsHitTesting(false)
    }
}

struct ProgressIndicatorSection: View {
    @Bindable var settingsVM: SettingsViewModel
    let toggleTitle: String
    let enabled: Binding<Bool>
    let scope: Binding<MiniPlayerProgressScope>
    let thickness: Binding<Double>
    @Environment(\.readerPalette) private var readerPalette
    @Environment(\.colorScheme) private var colorScheme

    private var paletteRowBackground: Color? {
        #if os(macOS)
        return nil
        #else
        return readerPalette.map { $0.resolved(for: colorScheme).cardBackground }
        #endif
    }

    var body: some View {
        Section {
            Toggle(isOn: enabled) {
                Label(toggleTitle, systemImage: "minus")
            }

            if enabled.wrappedValue {
                Picker("Shows Progress In", selection: scope) {
                    Text("Chapter").tag(MiniPlayerProgressScope.chapter)
                    Text("Book").tag(MiniPlayerProgressScope.book)
                }

                VStack(alignment: .leading, spacing: 4) {
                    Text(
                        "Thickness: \(Int(thickness.wrappedValue))pt"
                    )
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    Slider(
                        value: thickness,
                        in: 1...8,
                        step: 1,
                    )
                }
            }
        } header: {
            Text("Progress Indicator")
        } footer: {
            Text(
                "Small line indicator at very bottom of screen to show how far "
                    + "you are in chapter or book."
            )
        }
        .listRowBackground(paletteRowBackground)
    }
}

struct CustomizeCardContainer<Content: View>: View {
    let title: String
    var onReset: (() -> Void)? = nil
    var compactHeight = false
    @ViewBuilder let content: () -> Content
    @Environment(\.dismiss) private var dismiss
    @Environment(\.readerPalette) private var readerPalette
    @Environment(\.colorScheme) private var colorScheme

    @State private var confirmingReset = false
    #if os(macOS)
    @State private var openingConfig: StorytellerGlobalConfig?
    #endif

    var body: some View {
        NavigationStack {
            content()
                .readerPaletteModalSurface(readerPalette)
                #if os(iOS)
                .readerPaletteNavigationBar(readerPalette, colorScheme: colorScheme)
                #endif
                .navigationTitle(title)
                #if os(iOS)
                .navigationBarTitleDisplayMode(.inline)
                #endif
                #if os(macOS)
                .task {
                    openingConfig = await SettingsActor.shared.config
                }
                #endif
                .toolbar {
                    #if os(macOS)
                    if onReset != nil {
                        ToolbarItem(placement: .destructiveAction) {
                            Button("Reset") { confirmingReset = true }
                        }
                    }
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Cancel") { cancelChanges() }
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Save") { dismiss() }
                    }
                    #else
                    if onReset != nil {
                        ToolbarItem(placement: .cancellationAction) {
                            Button("Reset") { confirmingReset = true }
                        }
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Done") { dismiss() }
                    }
                    #endif
                }
                .confirmationDialog(
                    "Reset \(title) to defaults?",
                    isPresented: $confirmingReset,
                    titleVisibility: .visible,
                ) {
                    Button("Reset \(title)", role: .destructive) { onReset?() }
                    Button("Cancel", role: .cancel) {}
                } message: {
                    Text("Only the settings on this page change.")
                }
        }
        #if os(macOS)
        .frame(
            minWidth: 520, idealWidth: 560,
            minHeight: compactHeight ? 240 : 600, idealHeight: compactHeight ? 240 : 680,
        )
        #endif
    }

    #if os(macOS)
    private func cancelChanges() {
        guard let openingConfig else {
            dismiss()
            return
        }
        Task {
            try? await SettingsActor.shared.resetConfig(openingConfig)
            await MainActor.run { dismiss() }
        }
    }
    #endif
}
#endif
