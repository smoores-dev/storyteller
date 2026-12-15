#if os(iOS)
import SwiftUI

/// Navigation wrapper around the shared book-details surface.
struct iOSBookDetailView: View {
    let item: BookMetadata
    let mediaKind: MediaKind

    @Environment(MediaViewModel.self) private var mediaViewModel
    @Environment(\.editMetadataAction) private var editMetadataAction
    @State private var showingOptionsSheet = false
    @State private var relatedBook: BookMetadata?
    @State private var inlineEdit = InlineMetadataEditModel()

    private var baseItem: BookMetadata {
        mediaViewModel.library.bookMetaData.first { $0.id == item.id } ?? item
    }

    private var currentItem: BookMetadata {
        let requestedItem = relatedBook ?? item
        return mediaViewModel.library.bookMetaData.first { $0.id == requestedItem.id }
            ?? requestedItem
    }

    var body: some View {
        MediaGridInfoSidebar(
            item: baseItem,
            mediaKind: mediaKind,
            onClose: {},
            onReadNow: {},
            onRename: {},
            onDelete: {},
            showsInspectorToolbar: false,
            onRelatedItemChange: { relatedBook = $0 },
            inlineEditModel: inlineEdit,
        )
        .metadataLinkDestinations(mediaKind: mediaKind)
        .navigationTitle("")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(.hidden, for: .navigationBar)
        .toolbarColorScheme(.dark, for: .navigationBar)
        .navigationBarBackButtonHidden(relatedBook != nil)
        .toolbar {
            if inlineEdit.isEditing {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        inlineEdit.endEditMode()
                    } label: {
                        Image(systemName: "checkmark")
                    }
                    .accessibilityLabel("Done editing")
                }
            }
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    showingOptionsSheet = true
                } label: {
                    Image(systemName: "ellipsis")
                }
            }
        }
        .sheet(isPresented: $showingOptionsSheet) {
            BookOptionsSheet(
                item: currentItem,
                editMetadataAction: editMetadataAction,
                quickEditAction: quickEditAction,
            )
            .presentationDetents([.medium])
            .presentationDragIndicator(.visible)
        }
        .onAppear {
            mediaViewModel.prioritizeFullCovers(for: currentItem)
        }
        .navigationDestination(for: SeriesNavIdentifier.self) { series in
            MediaGridView(
                title: series.name,
                searchText: "",
                mediaKind: mediaKind,
                viewOptionsKey: "seriesView.\(mediaKind.rawValue)",
                tagFilter: nil,
                seriesFilter: series.name,
                statusFilter: nil,
                defaultSort: "seriesPosition",
                preferredTileWidth: 110,
                minimumTileWidth: 90,
                columnBreakpoints: [
                    MediaGridView.ColumnBreakpoint(columns: 3, minWidth: 0)
                ],
                initialNarrationFilterOption: .both,
            )
            .navigationTitle(series.name)
        }
    }

    private var quickEditAction: (() -> Void)? {
        guard mediaViewModel.isServerBook(currentItem.id) else { return nil }
        return {
            Task { @MainActor in
                await inlineEdit.beginEditMode(
                    for: currentItem,
                    mediaViewModel: mediaViewModel,
                )
            }
        }
    }
}

private struct BookOptionsSheet: View {
    let item: BookMetadata
    let editMetadataAction: MetadataEditorAction?
    let quickEditAction: (() -> Void)?

    @Environment(MediaViewModel.self) private var mediaViewModel
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @State private var showDeleteConfirmation = false

    private var currentItem: BookMetadata {
        mediaViewModel.library.bookMetaData.first { $0.id == item.id } ?? item
    }

    var body: some View {
        NavigationStack {
            List {
                if let quickEditAction {
                    Button {
                        dismiss()
                        Task { @MainActor in
                            await Task.yield()
                            quickEditAction()
                        }
                    } label: {
                        Label("Quick Edit", systemImage: "pencil.line")
                    }
                }

                if let editMetadataAction {
                    Button {
                        dismiss()
                        Task { @MainActor in
                            await Task.yield()
                            editMetadataAction([item.id])
                        }
                    } label: {
                        Label("Edit Metadata...", systemImage: "pencil")
                    }
                }

                if mediaViewModel.isServerBook(item.id) {
                    Button {
                        Task { @MainActor in
                            await openInWeb()
                        }
                    } label: {
                        Label("Open in Web", systemImage: "safari")
                    }
                }

                if mediaViewModel.isLocalFolderBook(item.id) {
                    Section {
                        Button(role: .destructive) {
                            showDeleteConfirmation = true
                        } label: {
                            Label("Delete from Folder", systemImage: "trash")
                        }
                    }
                }
            }
            .navigationTitle("Options")
            .navigationBarTitleDisplayMode(.inline)
            .confirmationDialog(
                "Delete \(currentItem.title)?",
                isPresented: $showDeleteConfirmation,
                titleVisibility: .visible,
            ) {
                Button("Delete", role: .destructive) {
                    Task {
                        if await mediaViewModel.deleteFolderBook(currentItem) {
                            dismiss()
                        }
                    }
                }
            } message: {
                Text(
                    "This permanently deletes \(currentItem.title) and all its files from the folder source."
                )
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Done") {
                        dismiss()
                    }
                }
            }
        }
    }

    private func openInWeb() async {
        guard
            let credentials = try? await AuthenticationActor.shared.loadCredentials(
                sourceID: item.sourceID
            ),
            var url = URL(string: credentials.url)
        else { return }
        url.append(path: "books/\(item.id.uuid)")
        openURL(url)
        dismiss()
    }
}

#endif
