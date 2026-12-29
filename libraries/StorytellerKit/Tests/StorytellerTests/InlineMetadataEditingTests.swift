import Foundation
import SwiftUI
import Testing

@testable import StorytellerAppleKit
@testable import StorytellerKit

@Test func publicationDateWireValueExpandsBareYear() {
    #expect(
        InlineMetadataParsing.publicationDateWireValue("2020") == "2020-01-01T00:00:00.000Z"
    )
    #expect(
        InlineMetadataParsing.publicationDateWireValue(" 1999 ") == "1999-01-01T00:00:00.000Z"
    )
}

@Test func publicationDateWireValuePreservesFullDate() {
    #expect(
        InlineMetadataParsing.publicationDateWireValue("2020-01-15")
            == "2020-01-15T00:00:00.000Z"
    )
    #expect(
        InlineMetadataParsing.publicationDateWireValue("2024-02-29")
            == "2024-02-29T00:00:00.000Z"
    )
}

@Test func publicationDateWireValueRejectsInvalidInput() {
    #expect(InlineMetadataParsing.publicationDateWireValue("") == nil)
    #expect(InlineMetadataParsing.publicationDateWireValue("banana") == nil)
    #expect(InlineMetadataParsing.publicationDateWireValue("20") == nil)
    #expect(InlineMetadataParsing.publicationDateWireValue("2020-1-5") == nil)
    #expect(InlineMetadataParsing.publicationDateWireValue("2020-13-01") == nil)
    #expect(InlineMetadataParsing.publicationDateWireValue("2023-02-29") == nil)
    #expect(InlineMetadataParsing.publicationDateWireValue("2020-01-15T00:00:00.000Z") == nil)
}

@Test func nameListSplitsTrimsAndDropsEmpties() {
    #expect(
        InlineMetadataParsing.nameList(from: " Ann Leckie , John Scalzi ,, ")
            == ["Ann Leckie", "John Scalzi"]
    )
    #expect(InlineMetadataParsing.nameList(from: "") == [])
    #expect(InlineMetadataParsing.nameList(from: " , ,") == [])
    #expect(InlineMetadataParsing.nameList(from: "solo") == ["solo"])
}

@Test func positionStringDropsWholeNumberFraction() {
    #expect(InlineMetadataParsing.positionString(nil as Float?) == "")
    #expect(InlineMetadataParsing.positionString(3 as Float) == "3")
    #expect(InlineMetadataParsing.positionString(2.5 as Float) == "2.5")
    #expect(InlineMetadataParsing.positionString(0.1 as Float) == "0.1")
}

@Test func detailSeriesKeepsAllEntriesWithFeaturedFirst() throws {
    let series = try seriesEditingFixture()
    let ordered = BookSeries.featuredFirst(series)
    #expect(ordered.map(\.name) == ["Featured", "Secondary", "Other"])
    #expect(ordered.map(\.uuid) == ["featured", "secondary", "other"])
    #expect(BookSeries.featuredFirst([]).isEmpty)
    #expect(BookSeries.featuredFirst(Array(series.prefix(1))) == Array(series.prefix(1)))
}

@MainActor
@Test func seriesEditingPayloadPreservesOtherMemberships() throws {
    let book = try seriesEditingBook()
    var editable = MetadataEditorViewModel.EditableBook(from: book)
    editable.series[2].position = "2.5"
    editable.dirtyFields.insert("series")
    let editor = MetadataEditorViewModel()
    let payload = try #require(editor.buildPayload(for: editable))
    #expect(payload.series?.count == 3)
    #expect(payload.series?.map(\.uuid) == ["secondary", "featured", "other"])
    #expect(payload.series?.map(\.featured) == [false, true, false])
    #expect(payload.series?.last?.position == 2.5)

    editable.series[2].name = "Different Series"
    let renamed = try #require(editor.buildPayload(for: editable))
    #expect(renamed.series?.last?.uuid == nil)
    #expect(renamed.series?.first?.uuid == "secondary")
    #expect(renamed.series?[1].uuid == "featured")

    editable.series.remove(at: 0)
    let removed = try #require(editor.buildPayload(for: editable))
    #expect(removed.series?.map(\.name) == ["Featured", "Different Series"])
}

@MainActor
@Test func featuredSeriesSelectionReplacesThePreviousSelection() throws {
    let book = try seriesEditingBook()
    @Bindable var editor = MetadataEditorViewModel()
    editor.books = [.init(from: book)]
    let rows = $editor.books[0].series
    let selected = rows.featuredSeries(rows.wrappedValue[2].id) {
        editor.markDirty(field: "series", for: book.id)
    }
    selected.wrappedValue = true
    let payload = try #require(editor.buildPayload(for: editor.books[0]))
    #expect(payload.series?.map(\.featured) == [false, false, true])
    #expect(payload.series?.map(\.uuid) == ["secondary", "featured", "other"])
    #expect(payload.series?.map(\.position) == [1, 3, 2])
    selected.wrappedValue = false
    #expect(rows.wrappedValue.allSatisfy { !$0.featured })
}

private func seriesEditingBook() throws -> BookMetadata {
    BookMetadata(
        bookID: BookID(sourceID: "server", uuid: "book"),
        title: "Book",
        subtitle: nil,
        description: nil,
        language: nil,
        createdAt: nil,
        updatedAt: nil,
        publicationDate: nil,
        authors: nil,
        narrators: nil,
        creators: nil,
        series: try seriesEditingFixture(),
        tags: nil,
        collections: nil,
        ebook: nil,
        audiobook: nil,
        readaloud: nil,
        status: nil,
        position: nil,
        rating: nil,
    )
}

private func seriesEditingFixture() throws -> [BookSeries] {
    try JSONDecoder().decode(
        [BookSeries].self,
        from: Data(
            """
            [
                {"uuid":"secondary","name":"Secondary","featured":0,"position":1},
                {"uuid":"featured","name":"Featured","featured":1,"position":3},
                {"uuid":"other","name":"Other","featured":0,"position":2}
            ]
            """.utf8
        ),
    )
}
