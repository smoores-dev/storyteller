#if os(iOS) || os(macOS)
import SwiftUI

struct BookStatusSection: View {
    let item: BookMetadata
    #if os(macOS)
    var hoverToEdit = false
    #endif
    @Environment(MediaViewModel.self) private var mediaViewModel: MediaViewModel
    @State private var selection: BookStatus?
    @State private var isUpdating = false
    @State private var errorMessage: String?
    @State private var showingSearch = false
    @State private var searchText = ""

    private var currentItem: BookMetadata {
        mediaViewModel.library.bookMetaData.first { $0.id == item.id } ?? item
    }

    private var statuses: [BookStatus] {
        mediaViewModel.availableStatusesBySourceID[currentItem.sourceID] ?? []
    }

    var body: some View {
        Group {
            #if os(macOS)
            if hoverToEdit {
                InlineMetadataHoverControl(keepVisible: isUpdating || showingSearch) {
                    statusText
                } control: {
                    statusMenu
                        .frame(width: 16, height: 20)
                        .help("Edit reading status")
                }
            } else {
                statusRow
            }
            #else
            statusRow
            #endif
        }
        .onAppear { selection = currentItem.status }
        .onChange(of: currentItem.status) { _, status in selection = status }
    }

    private var statusText: some View {
        Text(selection?.displayLabel ?? "Set status")
            .font(.callout)
            .multilineTextAlignment(.center)
    }

    private var statusRow: some View {
        statusText
            .padding(.horizontal, 52)
            .overlay(alignment: .trailing) {
                statusMenu.frame(width: 44, height: 44)
            }
    }

    private var statusMenu: some View {
        Group {
            if statuses.count > 8 {
                Button {
                    searchText = ""
                    showingSearch = true
                } label: {
                    controlLabel
                }
                .popover(isPresented: $showingSearch) {
                    VStack(spacing: 8) {
                        TextField("Search statuses", text: $searchText)
                            .textFieldStyle(.roundedBorder)
                        ScrollView {
                            VStack(alignment: .leading, spacing: 4) {
                                ForEach(
                                    statuses.filter {
                                        searchText.isEmpty
                                            || $0.displayLabel.localizedCaseInsensitiveContains(
                                                searchText
                                            )
                                    },
                                    id: \.name,
                                ) { status in
                                    statusButton(status)
                                }
                                if searchText.isEmpty
                                    || "None".localizedCaseInsensitiveContains(searchText)
                                {
                                    statusButton(nil)
                                }
                            }
                        }
                        .frame(maxHeight: 280)
                    }
                    .padding(12)
                    .frame(width: 260)
                    .presentationCompactAdaptation(.popover)
                }
            } else {
                Menu {
                    ForEach(statuses, id: \.name) { status in statusButton(status) }
                    statusButton(nil)
                } label: {
                    controlLabel
                }
                #if os(macOS)
                .menuStyle(.button)
                #else
                .menuStyle(.borderlessButton)
                #endif
                .menuIndicator(.hidden)
            }
        }
        .buttonStyle(.plain)
        .disabled(isUpdating)
        .accessibilityLabel("Edit reading status: \(selection?.displayLabel ?? "None")")
        .alert(
            "Cannot Change Status",
            isPresented: Binding(
                get: { errorMessage != nil },
                set: { if !$0 { errorMessage = nil } },
            ),
        ) {
            Button("OK", role: .cancel) { errorMessage = nil }
        } message: {
            Text(errorMessage ?? "Could not save the reading status.")
        }
    }

    private var controlLabel: some View {
        Group {
            if isUpdating {
                ProgressView().controlSize(.small)
            } else {
                Image(systemName: "pencil")
                    .font(.caption.weight(.semibold))
            }
        }
        .foregroundStyle(.secondary)
        #if os(macOS)
        .frame(width: hoverToEdit ? 16 : 44, height: hoverToEdit ? 20 : 44)
        #else
        .frame(width: 44, height: 44)
        #endif
        .contentShape(Rectangle())
    }

    private func statusButton(_ status: BookStatus?) -> some View {
        Button {
            showingSearch = false
            guard (selection?.uuid ?? selection?.name) != (status?.uuid ?? status?.name) else {
                return
            }
            isUpdating = true
            Task { await updateStatus(to: status) }
        } label: {
            HStack {
                Text(status?.displayLabel ?? "None")
                Spacer()
                if (selection?.uuid ?? selection?.name) == (status?.uuid ?? status?.name) {
                    Image(systemName: "checkmark")
                }
            }
            .contentShape(Rectangle())
        }
    }

    private func updateStatus(to status: BookStatus?) async {
        defer { isUpdating = false }
        let success: Bool
        if let status {
            if mediaViewModel.isServerBook(item.id), let uuid = status.uuid {
                success = await BookServiceActor.shared.updateStatus(
                    forBooks: [item.id],
                    toStatusUUID: uuid,
                )
            } else {
                success = await BookServiceActor.shared.updateStatus(
                    forBooks: [item.id],
                    toStatusNamed: status.name,
                )
            }
        } else {
            success = await BookServiceActor.shared.clearStatus(forBooks: [item.id])
        }
        if success {
            selection = status
        } else {
            errorMessage = "Could not save the reading status. Check your connection and try again."
        }
    }
}
#endif
