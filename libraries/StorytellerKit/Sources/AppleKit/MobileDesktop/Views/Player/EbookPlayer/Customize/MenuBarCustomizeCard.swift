#if os(iOS) || os(macOS)
import SwiftUI

struct MenuBarCustomizeCard: View {
    @Bindable var settingsVM: SettingsViewModel
    @Environment(\.colorScheme) private var colorScheme
    @State private var selectedSlot: SlotRef?

    var body: some View {
        CustomizeCardContainer(title: "Menu Bar", onReset: resetToDefaults, compactHeight: true) {
            VStack(alignment: .leading, spacing: 8) {
                MenuBarPreviewFrame(
                    backgroundColor: pageBackground,
                    foregroundColor: pageForeground,
                ) {
                    barPreview
                }
                .frame(height: 150)
                .padding(.top, 4)

                Text("Tap + to add a complication. When the bar fills up, open … to add more.")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.horizontal, 16)
            }
            .frame(maxHeight: .infinity, alignment: .top)
        }
        .sheet(item: $selectedSlot) { slot in
            ComplicationPickerSheet(
                slot: slot,
                current: settingsVM.slotComplication(slot),
                display: .sample,
                onSelect: { comp in
                    settingsVM.setSlotComplication(comp, at: slot)
                },
            )
        }
        .onAppear {
            settingsVM.menuBarSlots.removeAll { $0 == .none }
            settingsVM.normalizeSlotArrays()
        }
    }

    private var previewDisplay: MiniPlayerDisplayModel {
        var display = MiniPlayerDisplayModel.sample
        display.sleepTimerRemaining = nil
        display.sleepTimerEndOfChapter = false
        return display
    }

    private var barPreview: some View {
        HStack(spacing: 0) {
            Image(systemName: "chevron.left")
                .frame(width: 44, height: 44)

            ComplicationOverflowRow(
                slots: settingsVM.menuBarSlots + [.none],
                display: previewDisplay,
                actions: .noop,
                tint: pageForeground,
                editSlot: { selectedSlot = SlotRef(region: .menuBar, index: $0) },
            )
            .foregroundStyle(pageForeground)

            #if os(iOS)
            if UIDevice.current.userInterfaceIdiom == .pad {
                Image(systemName: "sidebar.trailing")
                    .frame(width: 44, height: 44)
            }
            #endif
            Image(systemName: "slider.horizontal.3")
                .frame(width: 44, height: 44)
        }
        .font(.system(size: 20))
        .foregroundStyle(pageForeground.opacity(0.5))
        .padding(.horizontal, 4)
        .padding(.top, 10)
        .padding(.bottom, 4)
        .background(pageBackground)
    }

    private func resetToDefaults() {
        settingsVM.menuBarSlots = StorytellerGlobalConfig.ReadingBar.defaultMenuBarSlots
        settingsVM.normalizeSlotArrays()
        settingsVM.save()
    }

    private var pageBackground: Color { settingsVM.pageBackground(for: colorScheme) }
    private var pageForeground: Color { settingsVM.pageForeground(for: colorScheme) }
}

/// Top-half mirror of MiniPlayerPreviewFrame.
struct MenuBarPreviewFrame<Chrome: View>: View {
    let backgroundColor: Color
    let foregroundColor: Color
    @ViewBuilder let chrome: () -> Chrome

    private let bezelShape = UnevenRoundedRectangle(
        topLeadingRadius: 38,
        bottomLeadingRadius: 8,
        bottomTrailingRadius: 8,
        topTrailingRadius: 38,
        style: .continuous,
    )

    var body: some View {
        ZStack(alignment: .top) {
            backgroundColor

            fakePage
                .frame(maxHeight: .infinity, alignment: .bottom)

            chrome()
        }
        .clipShape(bezelShape)
        .overlay(
            bezelShape
                .strokeBorder(Color.primary.opacity(0.25), lineWidth: 4)
        )
        .padding(.horizontal, 4)
    }

    private var fakePage: some View {
        VStack(alignment: .leading, spacing: 7) {
            ForEach(0..<12, id: \.self) { line in
                RoundedRectangle(cornerRadius: 2)
                    .fill(foregroundColor.opacity(0.35))
                    .frame(height: 6)
                    .frame(maxWidth: .infinity)
                    .padding(.trailing, lineTrailingPadding(line))
            }
        }
        .padding(.horizontal, 22)
        .padding(.bottom, 18)
    }

    private func lineTrailingPadding(_ line: Int) -> CGFloat {
        switch line % 5 {
            case 0: return 0
            case 1: return 12
            case 2: return 4
            case 3: return 40
            default: return 8
        }
    }
}
#endif
