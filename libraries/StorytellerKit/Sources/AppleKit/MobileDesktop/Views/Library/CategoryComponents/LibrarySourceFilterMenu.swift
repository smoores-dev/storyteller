#if os(iOS) || os(macOS)
import SwiftUI

struct LibrarySourceFilterMenu: View {
    let sources: [BookSourceRecord]
    @Binding var selectedSourceID: BookSourceID?
    var allowsAll = true
    var allSourcesLabel = "All Sources"

    private var selectedName: String {
        sources.first { $0.id == selectedSourceID }?.name ?? allSourcesLabel
    }

    var body: some View {
        Menu {
            if allowsAll {
                Button {
                    selectedSourceID = nil
                } label: {
                    if selectedSourceID == nil {
                        Label(allSourcesLabel, systemImage: "checkmark").labelStyle(.titleAndIcon)
                    } else {
                        Text(allSourcesLabel)
                    }
                }
                Divider()
            }
            ForEach(sources) { source in
                Button {
                    selectedSourceID = source.id
                } label: {
                    if source.id == selectedSourceID {
                        Label(source.name, systemImage: "checkmark").labelStyle(.titleAndIcon)
                    } else {
                        Text(source.name)
                    }
                }
            }
        } label: {
            Label(selectedName, systemImage: "server.rack").lineLimit(1)
        }
        #if os(macOS)
        .libraryBarMenu()
        .compactLibraryControl("Source: \(selectedName)")
        #endif
        .accessibilityLabel("Source: \(selectedName)")
        .help("Source: \(selectedName)")
        .onChange(of: sources.map(\.id)) { _, ids in
            if allowsAll, let selectedSourceID, !ids.contains(selectedSourceID) {
                self.selectedSourceID = nil
            }
        }
    }
}
#endif
