#if os(iOS) || os(macOS)
import SwiftUI

struct StaticShelvesView: View {
    @Environment(MediaViewModel.self) private var mediaViewModel
    @State private var sourceID = ""

    private var sources: [BookSourceRecord] {
        mediaViewModel.bookSources.filter { $0.kind == .storyteller }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if sources.isEmpty {
                ContentUnavailableView(
                    "No Server Selected",
                    systemImage: "server.rack",
                    description: Text(
                        "Connect a server to browse shelves."
                    ),
                )
            } else if !sourceID.isEmpty {
                StaticShelfSourceView(
                    sourceID: $sourceID,
                    sources: sources,
                )
                .id(sourceID)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        #if os(iOS)
        .navigationTitle("Shelves")
        .navigationBarTitleDisplayMode(.inline)
        #endif
        .task(id: sources.map(\.id)) {
            if !sources.contains(where: { $0.id == sourceID }) {
                sourceID = sources.first?.id ?? ""
            }
        }
        #if os(macOS)
        .frame(minWidth: 500, minHeight: 420)
        #endif
    }
}

private struct StaticShelfSourceView: View {
    @Binding var sourceID: BookSourceID
    let sources: [BookSourceRecord]
    @Environment(MediaViewModel.self) private var mediaViewModel
    @State private var shelves: [UserShelf] = []
    @State private var selected: UserShelf?
    @State private var initialSelectedBook: BookMetadata?
    @State private var loading = true
    @State private var error: String?
    @State private var search = ""
    @AppStorage("viewLayout.staticShelves") private var layoutStyleRaw = CategoryLayoutStyle.fan
        .rawValue
    @AppStorage("coverPref.staticShelves") private var coverPrefRaw = CoverPreference
        .storytellerDouble.rawValue
    @AppStorage("staticShelves.showBookCountBadge") private var showBookCountBadge = true
    #if os(macOS)
    @State private var selectedGroupId: String?
    @State private var listWidth = CategoryListSidebarDefaults.width
    #endif
    @State private var sortByCount = false

    private var layoutStyle: CategoryLayoutStyle {
        CategoryLayoutStyle(rawValue: layoutStyleRaw) ?? .fan
    }
    private var coverPreference: CoverPreference {
        CoverPreference(rawValue: coverPrefRaw) ?? .storytellerDouble
    }
    private var categoryGroups: [CategoryGroup] {
        let sourceBooks = mediaViewModel.library.bookMetaData.filter { $0.sourceID == sourceID }
        let byUUID = Dictionary(
            sourceBooks.map { ($0.uuid, $0) },
            uniquingKeysWith: { first, _ in first },
        )
        return shelves.compactMap { shelf in
            let ids = shelf.orderedVisibleBookUUIDs(shelf.books.map(\.bookUuid))
            var books = ids.compactMap { byUUID[$0] }
            if !search.isEmpty && !shelf.name.localizedCaseInsensitiveContains(search) {
                books = books.filter {
                    HomeSectionDeriver.matchesSearchText($0, searchText: search)
                }
                if books.isEmpty { return nil }
            }
            return CategoryGroup(
                id: shelf.uuid,
                name: shelf.name,
                books: books,
                pinId: SidebarPinHelper.pinId(forStaticShelf: shelf, sourceID: sourceID),
            )
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            browser
            if let error { Text(error).foregroundStyle(.red).padding() }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .task { await reload() }
        .refreshable { await reload() }
    }

    private var browser: some View {
        Group {
            #if os(macOS)
            NavigationStack { browserContent }
                .environment(\.compactLibraryControls, true)
            #else
            browserContent
                .searchable(
                    text: $search,
                    placement: .navigationBarDrawer(displayMode: .always),
                    prompt: "Search",
                )
            #endif
        }
        .onChange(of: selected) { old, new in
            if old != nil && new == nil { Task { await reload() } }
        }
    }

    private var browserContent: some View {
        categoryContent
            .navigationDestination(item: $selected) { shelf in
                shelfDetail(shelf, initialBook: initialSelectedBook)
            }
    }

    @ViewBuilder
    private var categoryContent: some View {
        switch layoutStyle {
            case .fan:
                CategoryFanLayout(
                    groups: categoryGroups,
                    mediaKind: .ebook,
                    coverPreference: coverPreference,
                    sortByCount: sortByCount,
                    onNavigate: navigate,
                    header: { browserHeader },
                    stickyHeader: { browserControls },
                    contextMenuBuilder: { _ in EmptyView() },
                )
            case .grid:
                CategoryGridLayout(
                    groups: categoryGroups,
                    mediaKind: .ebook,
                    coverPreference: coverPreference,
                    sortByCount: sortByCount,
                    showBookCountBadge: showBookCountBadge,
                    onNavigate: navigate,
                    header: { browserHeader },
                    stickyHeader: { browserControls },
                    contextMenuBuilder: { _ in EmptyView() },
                )
            case .list:
                #if os(macOS)
                CategoryListSidebar(
                    sidebarTitle: "Shelves",
                    groups: categoryGroups,
                    selectedGroupId: $selectedGroupId,
                    listWidth: $listWidth,
                    sortByCount: $sortByCount,
                    rowContent: { group, isSelected, isHovered in
                        CategoryRowContent(
                            iconName: "rectangle.stack",
                            name: group.name,
                            bookCount: group.books.count,
                            isSelected: isSelected,
                            showBookCount: showBookCountBadge,
                            pinId: group.pinId,
                            isHovered: isHovered,
                        )
                    },
                    detailContent: { group in
                        if let shelf = shelves.first(where: { $0.uuid == group.id }) {
                            shelfDetail(shelf, initialBook: nil)
                        }
                    },
                    toolbarContent: {
                        viewOptions
                        if sources.count > 1 { sourceMenu }
                    },
                )
                #else
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        browserHeader.padding(.horizontal).padding(.bottom, 16)
                        ForEach(categoryGroups) { group in
                            Button {
                                navigate(group, nil)
                            } label: {
                                CategoryRowContent(
                                    iconName: "rectangle.stack",
                                    name: group.name,
                                    bookCount: group.books.count,
                                    isSelected: false,
                                )
                                .contentShape(Rectangle())
                            }.buttonStyle(.plain)
                            Divider().padding(.leading, 48)
                        }
                    }.padding(.top, 8)
                }
                #endif
        }
    }

    private var browserHeader: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Shelves").font(.storytellerTitle(size: 32))
            browserControls
        }
    }

    private var browserControls: some View {
        HStack {
            #if os(macOS)
            SidebarSortButton(sortByCount: $sortByCount)
            #endif
            viewOptions
            if sources.count > 1 { sourceMenu }
            if loading { ProgressView().controlSize(.small) }
            Spacer()
        }.font(.callout)
    }

    private var viewOptions: some View {
        CategoryViewOptionsMenu(
            layoutStyle: Binding(get: { layoutStyle }, set: { layoutStyleRaw = $0.rawValue }),
            coverPreference: Binding(
                get: { coverPreference },
                set: { coverPrefRaw = $0.rawValue },
            ),
            showBookCountBadge: $showBookCountBadge,
        )
    }

    private var sourceMenu: some View {
        LibrarySourceFilterMenu(
            sources: sources,
            selectedSourceID: Binding(
                get: { sourceID },
                set: { if let id = $0 { sourceID = id } },
            ),
            allowsAll: false,
        )
    }

    private func navigate(_ group: CategoryGroup, _ book: BookMetadata?) {
        initialSelectedBook = book
        selected = shelves.first { $0.uuid == group.id }
    }

    private func shelfDetail(_ shelf: UserShelf, initialBook: BookMetadata?) -> some View {
        StaticShelfBooksView(
            sourceID: sourceID,
            shelf: shelf,
            initialSelectedBook: initialBook,
        )
        .id(shelf)
    }

    private func reload() async {
        loading = true
        defer { loading = false }
        do {
            shelves = try await StaticShelfService.list(sourceID: sourceID)
            for shelf in shelves {
                let pin = SidebarPinHelper.pinId(forStaticShelf: shelf, sourceID: sourceID)
                if UserDefaults.standard.string(forKey: pin) != shelf.name {
                    UserDefaults.standard.set(shelf.name, forKey: pin)
                }
            }
            error = nil
        } catch { self.error = error.localizedDescription }
    }

}

private struct StaticShelfBooksView: View {
    let sourceID: BookSourceID
    let shelf: UserShelf
    var initialSelectedBook: BookMetadata? = nil
    @State private var books: [BookMetadata] = []
    @State private var error: String?
    @State private var loading = true
    @State private var useShelfOrder = true

    var body: some View {
        VStack {
            if loading {
                ProgressView().frame(maxHeight: .infinity)
            } else if let error {
                ContentUnavailableView(
                    "Could Not Load Shelf",
                    systemImage: "wifi.exclamationmark",
                    description: Text(error),
                )
            } else {
                MediaGridView(
                    title: shelf.name,
                    mediaKind: .ebook,
                    viewOptionsKey: "staticShelf.\(sourceID).\(shelf.uuid)",
                    initialNarrationFilterOption: .both,
                    initialSelectedItem: initialSelectedBook,
                    filteredItems: books,
                    preserveFilteredOrder: useShelfOrder,
                    emptyStateMessage: "No books on this shelf.",
                )
                .id(books.map(\.id))
                .id(useShelfOrder)
            }
        }
        .toolbar {
            ToolbarItem {
                Menu {
                    Toggle("Use shelf order", isOn: $useShelfOrder)
                    Button("Refresh") { Task { await reload() } }
                } label: {
                    Label("Shelf Actions", systemImage: "ellipsis.circle")
                }
            }
        }
        .task { await reload() }
        .refreshable { await reload() }
    }

    private func reload() async {
        loading = true
        defer { loading = false }
        if let result = await BookServiceActor.shared.fetchShelfBooks(
            uuid: shelf.uuid,
            sourceID: sourceID,
        ) {
            books = result
            error = nil
            if let fresh = await BookServiceActor.shared.fetchShelf(
                uuid: shelf.uuid,
                sourceID: sourceID,
            ) {
                let byUUID = Dictionary(
                    result.map { ($0.uuid, $0) },
                    uniquingKeysWith: { first, _ in first },
                )
                books = fresh.orderedVisibleBookUUIDs(result.map(\.uuid)).compactMap { byUUID[$0] }
            }
        } else {
            error = "Check your connection and try again."
        }
    }
}

struct StaticShelfPinnedView: View {
    let sourceID: BookSourceID
    let uuid: String
    @State private var shelf: UserShelf?
    @State private var loading = true
    var body: some View {
        Group {
            if loading {
                ProgressView()
            } else if let shelf {
                StaticShelfBooksView(sourceID: sourceID, shelf: shelf)
            } else {
                ContentUnavailableView(
                    "Shelf Unavailable",
                    systemImage: "rectangle.stack",
                    description: Text(
                        "The shelf may have been deleted, or this account may not have access."
                    ),
                )
            }
        }
        .task(id: sourceID + ":" + uuid) {
            loading = true
            shelf = nil
            if let result = await BookServiceActor.shared.fetchShelf(
                uuid: uuid,
                sourceID: sourceID,
            ),
                result.isStatic
            {
                shelf = result
            }
            loading = false
        }
    }
}
#endif
