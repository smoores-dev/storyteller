#if os(iOS) || os(macOS)
import SwiftUI

struct CollectionsView: View {
    let mediaKind: MediaKind
    #if os(iOS)
    @Binding var searchText: String
    #else
    let searchText: String
    #endif

    #if os(macOS)
    private var groupFilterText: String { "" }
    #else
    private var groupFilterText: String { searchText }
    #endif
    @Binding var sidebarSections: [SidebarSectionDescription]
    @Binding var selectedSidebarItem: SidebarItemDescription?
    @Binding var showSettings: Bool
    #if os(iOS)
    var showOfflineSheet: Binding<Bool>?
    #endif
    #if os(macOS)
    var onEditMetadata: (([BookID]) -> Void)? = nil
    #endif
    @Environment(MediaViewModel.self) private var mediaViewModel
    @State private var navigationPath = NavigationPath()
    @State private var selectedSourceID: BookSourceID?
    @AppStorage("viewLayout.collections") private var layoutStyleRaw: String = CategoryLayoutStyle
        .fan.rawValue
    @AppStorage("coverPref.collections") private var coverPrefRaw: String = CoverPreference
        .storytellerDouble
        .rawValue
    @AppStorage("collections.showBookCountBadge") private var showBookCountBadge: Bool = true

    #if os(macOS)
    @State private var selectedGroupId: String? = nil
    @State private var listWidth: CGFloat = CategoryListSidebarDefaults.width
    @State private var sortByCount = false
    #endif

    private var layoutStyle: CategoryLayoutStyle {
        CategoryLayoutStyle(rawValue: layoutStyleRaw) ?? .fan
    }
    private var coverPreference: CoverPreference {
        CoverPreference(rawValue: coverPrefRaw) ?? .preferEbook
    }

    #if os(iOS)
    private var hasConnectionError: Bool {
        if mediaViewModel.lastNetworkOpSucceeded == false { return true }
        if case .error = mediaViewModel.connectionStatus { return true }
        return false
    }
    private var connectionErrorIcon: String {
        if case .error = mediaViewModel.connectionStatus { return "exclamationmark.triangle" }
        return "wifi.slash"
    }
    #endif

    private var categoryGroups: [CategoryGroup] {
        let groups = mediaViewModel.booksByCollection(for: mediaKind).compactMap {
            group -> (collection: BookCollectionSummary?, books: [BookMetadata])? in
            let books = group.books.filter {
                selectedSourceID == nil || $0.sourceID == selectedSourceID
            }
            return books.isEmpty ? nil : (group.collection, books)
        }
        let filtered = filterGroups(groups)
        return filtered.compactMap { group in
            guard let sourceID = group.books.first?.sourceID else { return nil }
            let name = group.collection?.name ?? "Unknown Collection"
            let id = group.collection?.libraryID(sourceID: sourceID) ?? name
            return CategoryGroup(
                id: id,
                name: name,
                books: group.books,
                pinId: SidebarPinHelper.pinId(forCollection: id),
            )
        }
    }

    private func filterGroups(
        _ groups: [(collection: BookCollectionSummary?, books: [BookMetadata])]
    ) -> [(collection: BookCollectionSummary?, books: [BookMetadata])] {
        guard !groupFilterText.isEmpty else { return groups }
        let searchLower = groupFilterText.lowercased()
        return groups.compactMap { group in
            let nameMatches = group.collection?.name.lowercased().contains(searchLower) ?? false
            let filteredBooks = group.books.filter {
                $0.title.lowercased().contains(searchLower)
                    || $0.authors?.contains(where: {
                        $0.name?.lowercased().contains(searchLower) ?? false
                    }) ?? false
            }
            if nameMatches { return group }
            guard !filteredBooks.isEmpty else { return nil }
            return (collection: group.collection, books: filteredBooks)
        }
    }

    var body: some View {
        Group {
            #if os(macOS)
            macOSBody
            #else
            iOSBody
            #endif
        }
        #if os(macOS)
        .environment(\.compactLibraryControls, true)
        #endif
        .onChange(of: selectedSourceID) {
            navigationPath = NavigationPath()
            #if os(macOS)
            selectedGroupId = nil
            #endif
        }
    }

    private var sourceFilter: some View {
        LibrarySourceFilterMenu(
            sources: mediaViewModel.bookSources.filter { $0.kind == .storyteller },
            selectedSourceID: $selectedSourceID,
            allSourcesLabel: "All Servers",
        )
    }

    private func handleNavigation(_ group: CategoryGroup, _ book: BookMetadata?) {
        navigationPath.append(
            CollectionDetailNavigation(collectionIdentifier: group.id, initialSelectedBook: book)
        )
    }
}

#if os(iOS)
extension CollectionsView {
    private var iOSBody: some View {
        NavigationStack(path: $navigationPath) {
            Group {
                switch layoutStyle {
                    case .list: listContent
                    case .fan, .grid: fanGridContent
                }
            }
            .navigationTitle("Collections").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    HStack(spacing: 12) {
                        if hasConnectionError, let showOfflineSheet {
                            Button {
                                showOfflineSheet.wrappedValue = true
                            } label: {
                                Image(systemName: connectionErrorIcon).foregroundStyle(.red)
                            }
                        }
                        Button {
                            showSettings = true
                        } label: {
                            Label("Settings", systemImage: "gearshape")
                        }
                    }
                }
            }
            .searchable(
                text: $searchText,
                placement: .navigationBarDrawer(displayMode: .always),
                prompt: "Search",
            )
            .navigationDestination(for: CollectionDetailNavigation.self) { nav in
                collectionDetailView(
                    for: nav.collectionIdentifier,
                    initialSelectedItem: nav.initialSelectedBook,
                ).iOSLibraryToolbar(
                    showSettings: $showSettings,
                    showOfflineSheet: showOfflineSheet ?? .constant(false),
                )
            }
            .navigationDestination(for: SeriesDetailNavigation.self) { nav in
                seriesDetailView(for: nav.seriesName, initialSelectedItem: nav.initialSelectedBook)
                    .iOSLibraryToolbar(
                        showSettings: $showSettings,
                        showOfflineSheet: showOfflineSheet ?? .constant(false),
                    )
            }
            .navigationDestination(for: BookMetadata.self) { item in
                iOSBookDetailView(item: item, mediaKind: mediaKind).iOSLibraryToolbar(
                    showSettings: $showSettings,
                    showOfflineSheet: showOfflineSheet ?? .constant(false),
                )
            }
        }.environment(\.mediaNavigationPath, $navigationPath)
    }

    private var listContent: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                headerView.padding(.horizontal).padding(.bottom, 16)
                LazyVStack(spacing: 0) {
                    ForEach(categoryGroups) { group in
                        Button {
                            handleNavigation(group, nil)
                        } label: {
                            CategoryRowContent(
                                iconName: "rectangle.stack.fill",
                                name: group.name,
                                bookCount: group.books.count,
                                isSelected: false,
                            ).contentShape(Rectangle())
                        }.buttonStyle(.plain)
                        Divider().padding(.leading, 48)
                    }
                }
            }.padding(.top, 8)
        }
    }

    @ViewBuilder
    private var fanGridContent: some View {
        if layoutStyle == .fan {
            CategoryFanLayout(
                groups: categoryGroups,
                mediaKind: mediaKind,
                coverPreference: coverPreference,
                onNavigate: handleNavigation,
            ) { headerView }
        } else {
            CategoryGridLayout(
                groups: categoryGroups,
                mediaKind: mediaKind,
                coverPreference: coverPreference,
                showBookCountBadge: showBookCountBadge,
                onNavigate: handleNavigation,
            ) { headerView }
        }
    }

    private var headerView: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Collections").font(.storytellerTitle(size: 32))
            HStack {
                CategoryViewOptionsMenu(
                    layoutStyle: Binding(
                        get: { layoutStyle },
                        set: { layoutStyleRaw = $0.rawValue },
                    ),
                    coverPreference: Binding(
                        get: { coverPreference },
                        set: { coverPrefRaw = $0.rawValue },
                    ),
                    showBookCountBadge: $showBookCountBadge,
                )
                sourceFilter
                Spacer()
            }.font(.callout)
        }
    }

}
#endif

#if os(macOS)
extension CollectionsView {
    private var macOSBody: some View {
        NavigationStack(path: $navigationPath) {
            Group {
                switch layoutStyle {
                    case .list:
                        CategoryListSidebar(
                            sidebarTitle: "Collections",
                            groups: categoryGroups,
                            selectedGroupId: $selectedGroupId,
                            listWidth: $listWidth,
                            sortByCount: $sortByCount,
                            rowContent: { group, isSelected, isHovered in
                                CategoryRowContent(
                                    iconName: "rectangle.stack.fill",
                                    name: group.name,
                                    bookCount: group.books.count,
                                    isSelected: isSelected,
                                    showBookCount: showBookCountBadge,
                                    pinId: group.pinId,
                                    isHovered: isHovered,
                                )
                            },
                            detailContent: { group in
                                MediaGridView(
                                    title: group.name,
                                    searchText: searchText,
                                    mediaKind: mediaKind,
                                    viewOptionsKey: "collectionsView.\(mediaKind.rawValue)",
                                    collectionFilter: group.id,
                                    defaultSort: "titleAZ",
                                    tableContext: "category",
                                    preferredTileWidth: 120,
                                    minimumTileWidth: 50,
                                    initialNarrationFilterOption: .both,
                                    scrollPosition: nil,
                                    sourceFilterID: selectedSourceID,
                                )
                            },
                            toolbarContent: {
                                CategoryViewOptionsMenu(
                                    layoutStyle: Binding(
                                        get: { layoutStyle },
                                        set: { layoutStyleRaw = $0.rawValue },
                                    ),
                                    coverPreference: Binding(
                                        get: { coverPreference },
                                        set: { coverPrefRaw = $0.rawValue },
                                    ),
                                    showBookCountBadge: $showBookCountBadge,
                                )
                                sourceFilter
                            },
                            contextMenuBuilder: categoryContextMenu,
                        )
                    case .fan, .grid: fanGridContent
                }
            }
            .navigationDestination(for: CollectionDetailNavigation.self) { nav in
                collectionDetailView(
                    for: nav.collectionIdentifier,
                    initialSelectedItem: nav.initialSelectedBook,
                )
            }
            .navigationDestination(for: SeriesDetailNavigation.self) { nav in
                seriesDetailView(for: nav.seriesName, initialSelectedItem: nav.initialSelectedBook)
            }
        }
    }

    @ViewBuilder
    private var fanGridContent: some View {
        if layoutStyle == .fan {
            CategoryFanLayout(
                groups: categoryGroups,
                mediaKind: mediaKind,
                coverPreference: coverPreference,
                sortByCount: sortByCount,
                onNavigate: handleNavigation,
            ) {
                headerView
            } stickyHeader: {
                stickyHeaderView
            } contextMenuBuilder: {
                categoryContextMenu(for: $0)
            }
        } else {
            CategoryGridLayout(
                groups: categoryGroups,
                mediaKind: mediaKind,
                coverPreference: coverPreference,
                sortByCount: sortByCount,
                showBookCountBadge: showBookCountBadge,
                onNavigate: handleNavigation,
            ) {
                headerView
            } stickyHeader: {
                stickyHeaderView
            } contextMenuBuilder: {
                categoryContextMenu(for: $0)
            }
        }
    }

    private var headerView: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Collections").font(.storytellerTitle(size: 32))
            stickyHeaderView
        }
    }

    private var stickyHeaderView: some View {
        HStack {
            SidebarSortButton(sortByCount: $sortByCount)
            CategoryViewOptionsMenu(
                layoutStyle: Binding(get: { layoutStyle }, set: { layoutStyleRaw = $0.rawValue }),
                coverPreference: Binding(
                    get: { coverPreference },
                    set: { coverPrefRaw = $0.rawValue },
                ),
                showBookCountBadge: $showBookCountBadge,
            )
            sourceFilter
            Spacer()
        }.font(.callout)
    }

    @ViewBuilder
    private func categoryContextMenu(for group: CategoryGroup) -> some View {
        if let onEditMetadata {
            CategoryGroupMetadataContextMenuContent(
                group: group,
                onEditMetadata: onEditMetadata,
            )
        }
    }
}
#endif

extension CollectionsView {
    private func findCollectionName(for identifier: String) -> String {
        let groups = mediaViewModel.booksByCollection(for: mediaKind)
        for group in groups {
            if let collection = group.collection,
                let sourceID = group.books.first?.sourceID,
                collection.libraryID(sourceID: sourceID) == identifier
            {
                return collection.name
            }
        }
        return identifier
    }

    @ViewBuilder fileprivate func collectionDetailView(
        for collectionIdentifier: String,
        initialSelectedItem: BookMetadata? = nil,
    ) -> some View {
        let collectionName = findCollectionName(for: collectionIdentifier)
        #if os(iOS)
        MediaGridView(
            title: collectionName,
            searchText: "",
            mediaKind: mediaKind,
            viewOptionsKey: "collectionsView.\(mediaKind.rawValue)",
            collectionFilter: collectionIdentifier,
            defaultSort: "titleAZ",
            preferredTileWidth: 110,
            minimumTileWidth: 90,
            columnBreakpoints: [MediaGridView.ColumnBreakpoint(columns: 3, minWidth: 0)],
            initialNarrationFilterOption: .both,
            scrollPosition: nil,
            initialSelectedItem: initialSelectedItem,
            sourceFilterID: selectedSourceID,
        ).navigationTitle(collectionName)
        #else
        MediaGridView(
            title: collectionName,
            searchText: "",
            mediaKind: mediaKind,
            viewOptionsKey: "collectionsView.\(mediaKind.rawValue)",
            collectionFilter: collectionIdentifier,
            defaultSort: "titleAZ",
            preferredTileWidth: 120,
            minimumTileWidth: 50,
            initialNarrationFilterOption: .both,
            scrollPosition: nil,
            initialSelectedItem: initialSelectedItem,
            sourceFilterID: selectedSourceID,
        ).navigationTitle(collectionName)
        #endif
    }

    @ViewBuilder fileprivate func seriesDetailView(
        for seriesName: String,
        initialSelectedItem: BookMetadata? = nil,
    ) -> some View {
        #if os(iOS)
        MediaGridView(
            title: seriesName,
            searchText: "",
            mediaKind: mediaKind,
            viewOptionsKey: "collectionsView.\(mediaKind.rawValue)",
            seriesFilter: seriesName,
            defaultSort: "seriesPosition",
            preferredTileWidth: 110,
            minimumTileWidth: 90,
            columnBreakpoints: [MediaGridView.ColumnBreakpoint(columns: 3, minWidth: 0)],
            initialNarrationFilterOption: .both,
            scrollPosition: nil,
            initialSelectedItem: initialSelectedItem,
            sourceFilterID: selectedSourceID,
        ).navigationTitle(seriesName)
        #else
        MediaGridView(
            title: seriesName,
            searchText: "",
            mediaKind: mediaKind,
            viewOptionsKey: "collectionsView.\(mediaKind.rawValue)",
            seriesFilter: seriesName,
            defaultSort: "seriesPosition",
            preferredTileWidth: 120,
            minimumTileWidth: 50,
            onSeriesSelected: { newSeriesName in
                navigationPath.append(
                    SeriesDetailNavigation(seriesName: newSeriesName, initialSelectedBook: nil)
                )
            },
            initialNarrationFilterOption: .both,
            scrollPosition: nil,
            initialSelectedItem: initialSelectedItem,
            sourceFilterID: selectedSourceID,
        ).navigationTitle(seriesName)
        #endif
    }
}

#endif
