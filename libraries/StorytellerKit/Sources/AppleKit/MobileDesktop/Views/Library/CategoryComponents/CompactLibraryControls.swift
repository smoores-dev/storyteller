#if os(iOS) || os(macOS)
import SwiftUI

private struct CompactLibraryControlsKey: EnvironmentKey {
    static let defaultValue = false
}

extension EnvironmentValues {
    var compactLibraryControls: Bool {
        get { self[CompactLibraryControlsKey.self] }
        set { self[CompactLibraryControlsKey.self] = newValue }
    }
}

private struct CompactLibraryControl: ViewModifier {
    @Environment(\.compactLibraryControls) private var compact
    let title: String
    @ViewBuilder func body(content: Content) -> some View {
        #if os(macOS)
        if compact {
            content.labelStyle(.iconOnly).menuIndicator(.hidden)
                .accessibilityLabel(title).help(title)
        } else {
            content
        }
        #else
        content
        #endif
    }
}

extension View {
    func compactLibraryControl(_ title: String) -> some View {
        modifier(CompactLibraryControl(title: title))
    }
}

#if os(macOS)
struct CompactCategoryHeader<Header: View>: View {
    @Binding var filterText: String
    @ViewBuilder let header: () -> Header
    @State private var showingSearch = false
    @State private var searchFocusRequest = false
    var body: some View {
        VStack(alignment: .trailing, spacing: 8) {
            ZStack(alignment: .bottomTrailing) {
                header()
                Button {
                    withAnimation(.easeInOut(duration: 0.15)) {
                        showingSearch.toggle()
                        searchFocusRequest = showingSearch
                        if !showingSearch { filterText = "" }
                    }
                } label: {
                    Image(systemName: showingSearch ? "xmark" : "magnifyingglass")
                }
                .libraryBarButton()
                .help(showingSearch ? "Close filter" : "Filter")
                .accessibilityLabel(showingSearch ? "Close filter" : "Filter")
            }
            if showingSearch {
                DebouncedSearchField(
                    placeholder: "Filter",
                    searchText: $filterText,
                    focusRequest: $searchFocusRequest,
                )
                .frame(width: 240)
                .transition(.move(edge: .top).combined(with: .opacity))
            }
        }
    }
}
#endif
#endif
