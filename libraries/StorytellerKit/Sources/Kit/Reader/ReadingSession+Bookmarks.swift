import Foundation

extension ReadingSession {
    public func currentPageBookmarks(in highlights: [Highlight]) -> [Highlight] {
        guard let location = readerLocation, let href = location.href else { return [] }
        let visible = navigation.snapshot?.visibleIDs ?? []
        return highlights.filter { highlight in
            guard highlight.isBookmark, highlight.note?.isEmpty != false,
                highlight.locator.href == href
            else { return false }
            if let fragment = highlight.locator.locations?.fragments?.first,
                visible.contains(fragment)
            {
                return true
            }
            return location.cfi != nil && highlight.locator.locations?.partialCfi == location.cfi
        }
    }

    public func toggleCurrentPageBookmark() async -> [Highlight] {
        guard !bookmarkToggleInFlight, !isEnded else {
            return await BookmarkActor.shared.getHighlights(bookID: bookID)
        }
        bookmarkToggleInFlight = true
        defer { bookmarkToggleInFlight = false }
        let highlights = await BookmarkActor.shared.getHighlights(bookID: bookID)
        let existing = currentPageBookmarks(in: highlights)
        if !existing.isEmpty {
            for bookmark in existing where bookmark.note?.isEmpty != false {
                await BookmarkActor.shared.deleteHighlight(id: bookmark.id, bookID: bookID)
            }
        } else if let position = try? await commsBridge?.sendJsGetFirstVisiblePosition() {
            let locator = BookLocator(
                href: position.href,
                type: "application/xhtml+xml",
                title: position.title,
                locations: BookLocator.Locations(
                    fragments: position.elementId.map { [$0] },
                    progression: nil,
                    position: nil,
                    totalProgression: readerLocation?.fraction,
                    cssSelector: nil,
                    partialCfi: position.cfi,
                    domRange: nil,
                ),
                text: nil,
            )
            await BookmarkActor.shared.addHighlight(
                Highlight(
                    bookID: bookID,
                    locator: locator,
                    text: position.text,
                    color: nil,
                    note: nil,
                )
            )
        }
        return await BookmarkActor.shared.getHighlights(bookID: bookID)
    }
}
