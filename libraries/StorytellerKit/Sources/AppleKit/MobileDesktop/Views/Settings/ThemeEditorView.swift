#if os(iOS) || os(macOS)
import SwiftUI

struct ThemeEditorView: View {
    @Bindable var settingsVM: SettingsViewModel
    @State private var theme: ReaderTheme
    @State private var pendingTheme: ReaderTheme?
    @Environment(\.dismiss) private var dismiss
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.readerPalette) private var readerPalette
    @State private var draft: ReaderTheme
    @State private var originalFlatValues: FlatColorSnapshot?
    @State private var tab: ThemeEditorTab = .theme
    @State private var previewUserIndex = 0
    @State private var expandedPicker: String? = nil

    init(
        settingsVM: SettingsViewModel,
        theme: ReaderTheme,
        initialTab: ThemeEditorTab = .theme,
    ) {
        self.settingsVM = settingsVM
        self._theme = State(initialValue: theme)
        self._draft = State(initialValue: theme)
        self._tab = State(initialValue: initialTab)
    }

    private var isBuiltInEdit: Bool { theme.isBuiltIn }

    var body: some View {
        #if os(iOS)
        NavigationStack {
            editorContent
                .readerPaletteSurface(readerPalette)
                .readerPaletteNavigationBar(readerPalette, colorScheme: colorScheme)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .principal) { themeMenu }
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Cancel") { cancelEditing() }
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Save") { saveEditing() }
                    }
                }
        }
        .onAppear {
            guard originalFlatValues == nil else { return }
            captureOriginalValues()
            normalizeLegacyCoverValues()
            theme = draft
        }
        #else
        VStack(spacing: 0) {
            themeMenu.padding(.top, 10)
            editorContent
                .frame(minWidth: 600, minHeight: 500)
            Divider()
            HStack {
                Button("Cancel") { cancelEditing() }
                    .keyboardShortcut(.cancelAction)
                Spacer()
                Button("Save") { saveEditing() }
                    .keyboardShortcut(.defaultAction)
            }
            .padding(12)
        }
        .onAppear {
            guard originalFlatValues == nil else { return }
            captureOriginalValues()
            normalizeLegacyCoverValues()
            theme = draft
        }
        #endif
    }

    private var themeMenu: some View {
        Menu {
            ForEach(settingsVM.allThemes) { candidate in
                Button {
                    guard candidate.id != theme.id else { return }
                    if draft == theme {
                        switchTheme(to: candidate)
                    } else {
                        pendingTheme = candidate
                    }
                } label: {
                    if candidate.id == theme.id {
                        Label(candidate.name, systemImage: "checkmark")
                    } else {
                        Text(candidate.name)
                    }
                }
            }
        } label: {
            Text(theme.name).lineLimit(1)
            #if os(iOS)
            Image(systemName: "chevron.down").font(.caption)
            #endif
        }
        .fixedSize(horizontal: false, vertical: true)
        #if os(macOS)
        .frame(maxWidth: 260)
        #endif
    }

    private func switchTheme(to next: ReaderTheme) {
        if draft != theme, settingsVM.activeThemeId(for: colorScheme) == theme.id {
            restoreOriginalValues()
        }
        expandedPicker = nil
        previewUserIndex = 0
        draft = next
        normalizeLegacyCoverValues()
        theme = draft
    }

    private var editorContent: some View {
        VStack(spacing: 12) {
            ThemePreviewCard(theme: draft, previewUserColor: previewUserColor)
                .padding(.horizontal)
                .padding(.top, 8)

            Picker("Section", selection: $tab) {
                ForEach(ThemeEditorTab.allCases) { tab in
                    Text(tab.rawValue).tag(tab)
                }
            }
            .pickerStyle(.segmented)
            .labelsHidden()
            .padding(.horizontal)

            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    switch tab {
                        case .theme: themeTab
                        case .readaloud: readaloudSection
                        case .highlights: userHighlightsSection
                        case .advanced: customCSSSection
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding()
            }
        }
        .alert(
            "Discard changes to \(theme.name)?",
            isPresented: Binding(
                get: { pendingTheme != nil },
                set: { if !$0 { pendingTheme = nil } },
            ),
            presenting: pendingTheme,
        ) { next in
            Button("Discard and Switch", role: .destructive) { switchTheme(to: next) }
            Button("Cancel", role: .cancel) {}
        }
        .onChange(of: draft) { _, newDraft in
            pushLivePreview(newDraft)
        }
    }

    @ViewBuilder
    private var themeTab: some View {
        if isBuiltInEdit {
            Text(
                "This built-in theme stays available in its appearance mode. "
                    + "Restore the stock look anytime with Reset to Stock in Manage Themes."
            )
            .font(.caption)
            .foregroundStyle(.secondary)
        } else {
            nameField
            appearanceField
        }

        readerColorsSection
    }

    private var nameField: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Theme Name")
                .font(.headline)
            TextField("Theme Name", text: $draft.name)
                .textFieldStyle(.roundedBorder)
                #if os(macOS)
            .frame(maxWidth: 300)
                #endif
        }
    }

    private var appearanceField: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Show In")
                .font(.headline)
            Picker("Show In", selection: $draft.appearance) {
                Text("Light & Dark").tag(ThemeAppearance.any)
                Text("Light Only").tag(ThemeAppearance.light)
                Text("Dark Only").tag(ThemeAppearance.dark)
            }
            .pickerStyle(.segmented)
            .labelsHidden()
            #if os(macOS)
            .frame(maxWidth: 300)
            #endif
        }
    }

    private var derivesDark: Bool {
        draft.appearance == .dark || (draft.appearance == .any && colorScheme == .dark)
    }

    private var stockTheme: ReaderTheme {
        ReaderTheme.allBuiltIn.first { $0.id == theme.id }
            ?? (derivesDark ? .builtInDark : .builtInLight)
    }

    private var chromeTone: CoverHSB {
        readerPalette?.chromeHSB ?? CoverPaletteAdjustment.fallbackSurfaceHSB
    }

    private var readerColorsSection: some View {
        VStack(alignment: .leading, spacing: 20) {
            Text("Reader Colors")
                .font(.headline)

            ThemeColorSliders(
                label: "Background",
                value: $draft.backgroundColor,
                role: .background,
                dark: derivesDark,
                tone: chromeTone,
                stockValue: stockTheme.backgroundColor,
            )
            ThemeColorSliders(
                label: "Text",
                value: $draft.foregroundColor,
                role: .foreground,
                dark: derivesDark,
                tone: chromeTone,
                stockValue: stockTheme.foregroundColor,
            )
        }
    }

    private var readaloudSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text("Style")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                Picker("Style", selection: $draft.readaloudHighlightMode) {
                    Text("Background").tag("background")
                    Text("Text").tag("text")
                    Text("Underline").tag("underline")
                }
                .pickerStyle(.segmented)
                .labelsHidden()
                #if os(macOS)
                .frame(maxWidth: 300)
                #endif
            }

            ThemeColorSliders(
                label: "Highlight Color",
                value: $draft.highlightColor,
                role: .highlight,
                dark: derivesDark,
                tone: chromeTone,
                stockValue: derivesDark ? kDefaultHighlightColorDark : kDefaultHighlightColorLight,
            )

            switch draft.readaloudHighlightMode {
                case "text":
                    Toggle("Italic", isOn: $draft.readaloudTextItalic)
                        #if os(macOS)
                    .frame(maxWidth: 300)
                        #endif
                    Toggle("Bold", isOn: $draft.readaloudTextBold)
                        #if os(macOS)
                    .frame(maxWidth: 300)
                        #endif
                case "underline":
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Underline Style")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        Picker("Underline Style", selection: $draft.readaloudUnderlineStyle) {
                            Text("Single").tag("solid")
                            Text("Double").tag("double")
                            Text("Squiggle").tag("squiggle")
                        }
                        .pickerStyle(.segmented)
                        .labelsHidden()
                        #if os(macOS)
                        .frame(maxWidth: 300)
                        #endif
                    }
                default:
                    VStack(alignment: .leading, spacing: 4) {
                        Text(
                            "Highlight Transparency: \(Int(draft.readaloudHighlightFade * 100))%"
                        )
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        Slider(value: $draft.readaloudHighlightFade, in: 0...0.9, step: 0.05)
                            #if os(macOS)
                        .frame(maxWidth: 300)
                            #endif
                        Text("Fades the highlight block into the page.")
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                    }

                    VStack(alignment: .leading, spacing: 4) {
                        Text("Line Height: \(String(format: "%.1fx", draft.highlightThickness))")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        Slider(value: $draft.highlightThickness, in: 0.6...4.0, step: 0.1)
                            #if os(macOS)
                        .frame(maxWidth: 300)
                            #endif
                    }
            }
        }
    }

    private var userHighlightsSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("User Highlight Colors")
                .font(.headline)

            VStack(alignment: .leading, spacing: 4) {
                Text("Highlight Style")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                Picker("Style", selection: $draft.userHighlightMode) {
                    Text("Background").tag("background")
                    Text("Text").tag("text")
                    Text("Underline").tag("underline")
                }
                .pickerStyle(.segmented)
                .labelsHidden()
                #if os(macOS)
                .frame(maxWidth: 300)
                #endif
            }

            highlightRow(
                index: 0,
                label: $draft.userHighlightLabel1,
                hex: $draft.userHighlightColor1,
            )
            highlightRow(
                index: 1,
                label: $draft.userHighlightLabel2,
                hex: $draft.userHighlightColor2,
            )
            highlightRow(
                index: 2,
                label: $draft.userHighlightLabel3,
                hex: $draft.userHighlightColor3,
            )
            highlightRow(
                index: 3,
                label: $draft.userHighlightLabel4,
                hex: $draft.userHighlightColor4,
            )
            highlightRow(
                index: 4,
                label: $draft.userHighlightLabel5,
                hex: $draft.userHighlightColor5,
            )
            highlightRow(
                index: 5,
                label: $draft.userHighlightLabel6,
                hex: $draft.userHighlightColor6,
            )
        }
        .onChange(of: draft.userHighlightColor1) { _, _ in previewUserIndex = 0 }
        .onChange(of: draft.userHighlightColor2) { _, _ in previewUserIndex = 1 }
        .onChange(of: draft.userHighlightColor3) { _, _ in previewUserIndex = 2 }
        .onChange(of: draft.userHighlightColor4) { _, _ in previewUserIndex = 3 }
        .onChange(of: draft.userHighlightColor5) { _, _ in previewUserIndex = 4 }
        .onChange(of: draft.userHighlightColor6) { _, _ in previewUserIndex = 5 }
    }

    private static let cssExamples: [(title: String, css: String)] = [
        (
            "Paragraph indents",
            "p {\n    text-indent: 1.5em !important;\n}",
        ),
        (
            "Space between paragraphs",
            "p {\n    margin-bottom: 0.75em !important;\n}",
        ),
        (
            "Uppercase headings",
            "h1, h2, h3 {\n    text-transform: uppercase !important;\n"
                + "    letter-spacing: 0.08em !important;\n}",
        ),
        (
            "Grayscale images",
            "img {\n    filter: grayscale(1);\n}",
        ),
        (
            "Extra top and bottom padding",
            "body {\n    padding-top: 1em !important;\n"
                + "    padding-bottom: 1em !important;\n}",
        ),
    ]

    private var customCSSSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Custom CSS")
                .font(.headline)
            TextEditor(
                text: Binding(
                    get: { draft.customCSS ?? "" },
                    set: { draft.customCSS = $0.isEmpty ? nil : $0 },
                )
            )
            .font(.system(.body, design: .monospaced))
            .frame(height: 100)
            .scrollContentBackground(.hidden)
            .padding(6)
            .background(
                RoundedRectangle(cornerRadius: 8)
                    .fill(Color.secondary.opacity(0.1))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 8)
                    .strokeBorder(Color.secondary.opacity(0.4), lineWidth: 1)
            )
            Text(
                "Styles the book itself. Most book styles carry !important, "
                    + "so your overrides usually need it too."
            )
            .font(.caption2)
            .foregroundStyle(.secondary)

            Text("Examples")
                .font(.headline)
                .padding(.top, 8)
            ForEach(Self.cssExamples, id: \.title) { example in
                Button {
                    let existing = draft.customCSS ?? ""
                    draft.customCSS =
                        existing.isEmpty ? example.css : existing + "\n\n" + example.css
                } label: {
                    VStack(alignment: .leading, spacing: 4) {
                        HStack {
                            Text(example.title)
                                .font(.subheadline.weight(.medium))
                                .foregroundStyle(.primary)
                            Spacer()
                            Image(systemName: "plus.circle")
                                .foregroundStyle(Color.accentColor)
                        }
                        Text(example.css)
                            .font(.system(.caption2, design: .monospaced))
                            .foregroundStyle(.secondary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .padding(8)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(Color.secondary.opacity(0.08))
                    )
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var previewUserColor: String {
        switch previewUserIndex {
            case 1: return draft.userHighlightColor2
            case 2: return draft.userHighlightColor3
            case 3: return draft.userHighlightColor4
            case 4: return draft.userHighlightColor5
            case 5: return draft.userHighlightColor6
            default: return draft.userHighlightColor1
        }
    }

    @ViewBuilder
    private func highlightRow(index: Int, label: Binding<String>, hex: Binding<String>) -> some View
    {
        let key = "user\(index)"
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 12) {
                Button {
                    withAnimation(.easeInOut(duration: 0.2)) {
                        expandedPicker = expandedPicker == key ? nil : key
                    }
                    if expandedPicker == key {
                        previewUserIndex = index
                    }
                } label: {
                    Circle()
                        .fill(Color(hex: hex.wrappedValue) ?? .clear)
                        .frame(width: 36, height: 36)
                        .overlay(
                            Circle().strokeBorder(Color.secondary.opacity(0.5), lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)

                TextField("Label", text: label)
                    .textFieldStyle(.roundedBorder)
            }

            if expandedPicker == key {
                InlineColorPicker(hex: hex)
                    .padding(.top, 10)
            }
        }
    }

    private func normalizeLegacyCoverValues() {
        if CoverReaderChrome.isToken(draft.backgroundColor) {
            draft.backgroundColor = CoverReaderChrome.defaultCoverValue(
                role: .background,
                dark: derivesDark,
            )
        }
        if CoverReaderChrome.isToken(draft.foregroundColor) {
            draft.foregroundColor = CoverReaderChrome.defaultCoverValue(
                role: .foreground,
                dark: derivesDark,
            )
        }
        if CoverReaderChrome.isToken(draft.highlightColor) {
            draft.highlightColor = CoverReaderChrome.defaultCoverValue(
                role: .highlight,
                dark: derivesDark,
            )
        }
    }

    private func captureOriginalValues() {
        originalFlatValues = FlatColorSnapshot(
            backgroundColor: settingsVM.backgroundColor,
            foregroundColor: settingsVM.foregroundColor,
            highlightColor: settingsVM.highlightColor,
            highlightThickness: settingsVM.highlightThickness,
            readaloudHighlightMode: settingsVM.readaloudHighlightMode,
            readaloudHighlightFade: settingsVM.readaloudHighlightFade,
            coverStrengthBackground: settingsVM.coverStrengthBackground,
            coverStrengthForeground: settingsVM.coverStrengthForeground,
            coverStrengthHighlight: settingsVM.coverStrengthHighlight,
            readaloudTextItalic: settingsVM.readaloudTextItalic,
            readaloudTextBold: settingsVM.readaloudTextBold,
            readaloudUnderlineStyle: settingsVM.readaloudUnderlineStyle,
            userHighlightColor1: settingsVM.userHighlightColor1,
            userHighlightColor2: settingsVM.userHighlightColor2,
            userHighlightColor3: settingsVM.userHighlightColor3,
            userHighlightColor4: settingsVM.userHighlightColor4,
            userHighlightColor5: settingsVM.userHighlightColor5,
            userHighlightColor6: settingsVM.userHighlightColor6,
            userHighlightLabel1: settingsVM.userHighlightLabel1,
            userHighlightLabel2: settingsVM.userHighlightLabel2,
            userHighlightLabel3: settingsVM.userHighlightLabel3,
            userHighlightLabel4: settingsVM.userHighlightLabel4,
            userHighlightLabel5: settingsVM.userHighlightLabel5,
            userHighlightLabel6: settingsVM.userHighlightLabel6,
            userHighlightMode: settingsVM.userHighlightMode,
            customCSS: settingsVM.customCSS,
        )
    }

    private func pushLivePreview(_ theme: ReaderTheme) {
        let isActive =
            settingsVM.activeThemeId(for: colorScheme) == theme.id
        guard isActive else { return }

        settingsVM.backgroundColor = theme.backgroundColor
        settingsVM.foregroundColor = theme.foregroundColor
        settingsVM.highlightColor = theme.highlightColor
        settingsVM.highlightThickness = theme.highlightThickness
        settingsVM.readaloudHighlightMode = theme.readaloudHighlightMode
        settingsVM.readaloudHighlightFade = theme.readaloudHighlightFade
        settingsVM.coverStrengthBackground = theme.coverStrengthBackground
        settingsVM.coverStrengthForeground = theme.coverStrengthForeground
        settingsVM.coverStrengthHighlight = theme.coverStrengthHighlight
        settingsVM.readaloudTextItalic = theme.readaloudTextItalic
        settingsVM.readaloudTextBold = theme.readaloudTextBold
        settingsVM.readaloudUnderlineStyle = theme.readaloudUnderlineStyle
        settingsVM.userHighlightColor1 = theme.userHighlightColor1
        settingsVM.userHighlightColor2 = theme.userHighlightColor2
        settingsVM.userHighlightColor3 = theme.userHighlightColor3
        settingsVM.userHighlightColor4 = theme.userHighlightColor4
        settingsVM.userHighlightColor5 = theme.userHighlightColor5
        settingsVM.userHighlightColor6 = theme.userHighlightColor6
        settingsVM.userHighlightLabel1 = theme.userHighlightLabel1
        settingsVM.userHighlightLabel2 = theme.userHighlightLabel2
        settingsVM.userHighlightLabel3 = theme.userHighlightLabel3
        settingsVM.userHighlightLabel4 = theme.userHighlightLabel4
        settingsVM.userHighlightLabel5 = theme.userHighlightLabel5
        settingsVM.userHighlightLabel6 = theme.userHighlightLabel6
        settingsVM.userHighlightMode = theme.userHighlightMode
        settingsVM.customCSS = theme.customCSS
        settingsVM.save()
    }

    private func saveEditing() {
        if isBuiltInEdit {
            settingsVM.updateBuiltInTheme(draft)
        } else {
            settingsVM.updateCustomTheme(draft)
        }
        // Re-resolve rather than applying the draft: saving an appearance
        // change can bump this theme off the current mode, and the flat
        // values must follow whichever theme is active now.
        settingsVM.applyActiveTheme(for: colorScheme)
        dismiss()
    }

    private func cancelEditing() {
        restoreOriginalValues()
        dismiss()
    }

    private func restoreOriginalValues() {
        if let snap = originalFlatValues {
            settingsVM.backgroundColor = snap.backgroundColor
            settingsVM.foregroundColor = snap.foregroundColor
            settingsVM.highlightColor = snap.highlightColor
            settingsVM.highlightThickness = snap.highlightThickness
            settingsVM.readaloudHighlightMode = snap.readaloudHighlightMode
            settingsVM.readaloudHighlightFade = snap.readaloudHighlightFade
            settingsVM.coverStrengthBackground = snap.coverStrengthBackground
            settingsVM.coverStrengthForeground = snap.coverStrengthForeground
            settingsVM.coverStrengthHighlight = snap.coverStrengthHighlight
            settingsVM.readaloudTextItalic = snap.readaloudTextItalic
            settingsVM.readaloudTextBold = snap.readaloudTextBold
            settingsVM.readaloudUnderlineStyle = snap.readaloudUnderlineStyle
            settingsVM.userHighlightColor1 = snap.userHighlightColor1
            settingsVM.userHighlightColor2 = snap.userHighlightColor2
            settingsVM.userHighlightColor3 = snap.userHighlightColor3
            settingsVM.userHighlightColor4 = snap.userHighlightColor4
            settingsVM.userHighlightColor5 = snap.userHighlightColor5
            settingsVM.userHighlightColor6 = snap.userHighlightColor6
            settingsVM.userHighlightLabel1 = snap.userHighlightLabel1
            settingsVM.userHighlightLabel2 = snap.userHighlightLabel2
            settingsVM.userHighlightLabel3 = snap.userHighlightLabel3
            settingsVM.userHighlightLabel4 = snap.userHighlightLabel4
            settingsVM.userHighlightLabel5 = snap.userHighlightLabel5
            settingsVM.userHighlightLabel6 = snap.userHighlightLabel6
            settingsVM.userHighlightMode = snap.userHighlightMode
            settingsVM.customCSS = snap.customCSS
            settingsVM.save()
        }
    }
}

private struct FlatColorSnapshot {
    let backgroundColor: String?
    let foregroundColor: String?
    let highlightColor: String?
    let highlightThickness: Double
    let readaloudHighlightMode: String
    let readaloudHighlightFade: Double
    let coverStrengthBackground: Double
    let coverStrengthForeground: Double
    let coverStrengthHighlight: Double
    let readaloudTextItalic: Bool
    let readaloudTextBold: Bool
    let readaloudUnderlineStyle: String
    let userHighlightColor1: String
    let userHighlightColor2: String
    let userHighlightColor3: String
    let userHighlightColor4: String
    let userHighlightColor5: String
    let userHighlightColor6: String
    let userHighlightLabel1: String
    let userHighlightLabel2: String
    let userHighlightLabel3: String
    let userHighlightLabel4: String
    let userHighlightLabel5: String
    let userHighlightLabel6: String
    let userHighlightMode: String
    let customCSS: String?
}

#endif
