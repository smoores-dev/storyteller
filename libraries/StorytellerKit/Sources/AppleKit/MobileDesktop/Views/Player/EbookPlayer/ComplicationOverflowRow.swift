#if os(iOS) || os(macOS)
import SwiftUI

struct ComplicationOverflowRow: View {
    let slots: [PlayerComplication]
    let display: MiniPlayerDisplayModel
    let actions: MiniPlayerActions
    let tint: Color
    var editSlot: ((Int) -> Void)? = nil

    var body: some View {
        GeometryReader { geometry in
            let capacity = min(slots.count, max(0, Int(geometry.size.width / 44)))
            ViewThatFits(in: .horizontal) {
                ForEach((0...capacity).reversed(), id: \.self) { count in
                    ComplicationOverflowCandidate(
                        slots: slots,
                        visibleCount: count,
                        display: display,
                        actions: actions,
                        tint: tint,
                        editSlot: editSlot,
                    )
                    .fixedSize(horizontal: true, vertical: false)
                }
            }
            .frame(maxWidth: .infinity, alignment: .trailing)
        }
        .frame(height: 44)
    }
}

private struct ComplicationOverflowCandidate: View {
    let slots: [PlayerComplication]
    let visibleCount: Int
    let display: MiniPlayerDisplayModel
    let actions: MiniPlayerActions
    let tint: Color
    let editSlot: ((Int) -> Void)?
    #if os(macOS)
    private let rowHeight: CGFloat = 32
    private let menuWidth: CGFloat = 220
    private let previewStyle = PlayerComplicationStyle.pickerThumb
    #else
    private let rowHeight: CGFloat = 44
    private let menuWidth: CGFloat = 260
    private let previewStyle = PlayerComplicationStyle.menuBar(tint: .primary)
    #endif
    @State private var showingOverflow = false
    @State private var pendingAction: (() -> Void)?

    var body: some View {
        HStack(spacing: 0) {
            ForEach(0..<visibleCount, id: \.self) { index in
                let complication = slots[index]
                PlayerComplicationView(
                    complication: complication,
                    display: display,
                    actions: actions,
                    style: .menuBar(tint: tint),
                )
                .frame(minWidth: 44, minHeight: 44)
                .allowsHitTesting(editSlot == nil)
                .accessibilityHidden(editSlot != nil)
                .overlay {
                    if let editSlot {
                        Button {
                            editSlot(index)
                        } label: {
                            RoundedRectangle(cornerRadius: 8)
                                .strokeBorder(tint.opacity(0.4), style: StrokeStyle(dash: [4, 3]))
                                .padding(2)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(
                            complication == .none ? "Add Complication" : complication.displayName
                        )
                    }
                }
            }
            if visibleCount < slots.count {
                Button {
                    showingOverflow.toggle()
                } label: {
                    Image(systemName: "ellipsis")
                        .font(.system(size: 20))
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .foregroundStyle(tint)
                .accessibilityLabel("More reader controls")
                .popover(isPresented: $showingOverflow) {
                    ScrollView {
                        LazyVStack(spacing: 4) {
                            ForEach(visibleCount..<slots.count, id: \.self) { index in
                                overflowRow(at: index)
                            }
                        }
                        .padding(10)
                    }
                    .font(.body)
                    .foregroundStyle(.primary)
                    .frame(
                        width: menuWidth,
                        height: min(
                            CGFloat(slots.count - visibleCount) * (rowHeight + 4) + 16,
                            440,
                        ),
                    )
                    .presentationCompactAdaptation(.popover)
                    .onDisappear {
                        let action = pendingAction
                        pendingAction = nil
                        action?()
                    }
                }
            }
        }
    }

    @ViewBuilder
    private func overflowRow(at index: Int) -> some View {
        let complication = slots[index]
        if complication == .none, let editSlot {
            Button {
                dismissThen { editSlot(index) }
            } label: {
                Image(systemName: "plus")
                    .font(.body.weight(.medium))
                    .frame(maxWidth: .infinity, minHeight: rowHeight)
                    .contentShape(Rectangle())
                    .overlay {
                        RoundedRectangle(cornerRadius: 7)
                            .strokeBorder(
                                .secondary.opacity(0.6),
                                style: StrokeStyle(dash: [4, 3]),
                            )
                    }
            }
            .foregroundStyle(.secondary)
            .buttonStyle(.plain)
            .accessibilityLabel("Add Complication")
        } else {
            HStack {
                Text(complication.displayName)
                Spacer(minLength: 8)
                PlayerComplicationView(
                    complication: complication,
                    display: display,
                    actions: overflowActions,
                    style: previewStyle,
                )
                .lineLimit(1)
                .fixedSize()
            }
            .frame(minHeight: rowHeight)
            .allowsHitTesting(editSlot == nil)
            .accessibilityHidden(editSlot != nil)
            .overlay {
                if let editSlot {
                    Button {
                        dismissThen { editSlot(index) }
                    } label: {
                        Color.clear.contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(complication.displayName)
                }
            }
        }
    }

    private func dismissThen(_ action: @escaping () -> Void) {
        pendingAction = action
        showingOverflow = false
    }

    private var overflowActions: MiniPlayerActions {
        var result = actions
        result.onOpenBookmarks = { dismissThen(actions.onOpenBookmarks) }
        result.onOpenReadingTimeline = { dismissThen(actions.onOpenReadingTimeline) }
        result.onOpenImageGallery = { dismissThen(actions.onOpenImageGallery) }
        result.onOpenSearch = { dismissThen(actions.onOpenSearch) }
        result.onOpenTextSettings = { dismissThen(actions.onOpenTextSettings) }
        result.onOpenSleepTimer = { dismissThen(actions.onOpenSleepTimer) }
        result.onOpenVolume = { dismissThen(actions.onOpenVolume) }
        return result
    }
}
#endif
