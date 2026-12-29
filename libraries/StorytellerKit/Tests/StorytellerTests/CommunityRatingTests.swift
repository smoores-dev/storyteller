import Foundation
import Testing

@testable import StorytellerAppleKit
@testable import StorytellerKit

private let communityRow = """
    {"uuid":"external","rating":4.25,"fetchedAt":"2026-12-06T12:00:00Z",
     "identifierValue":"123","identifierKind":"hardcover-book-id",
     "sourceUuid":"hardcover","sourceName":"Hardcover","sourceUrl":"https://hardcover.app",
     "sourceRatingMin":0,"sourceRatingMax":5}
    """

@Test func communityRatingsStaySeparateFromPersonalAndLegacyRatings() throws {
    let json = """
        {"uuid":"book","title":"Book","rating":1,
         "userBookRating":{"rating":3.5},"externalData":[\(communityRow)]}
        """
    let payload = try JSONDecoder().decode(
        StorytellerBookMetadataPayload.self,
        from: Data(json.utf8),
    )
    let book = payload.scoped(to: "server")
    #expect(book.rating == 3.5)
    #expect(book.externalData?.first?.rating == 4.25)
    let restored = try JSONDecoder().decode(BookMetadata.self, from: JSONEncoder().encode(book))
    #expect(restored == book)
    let wire = StorytellerBookMetadataPayload(book: restored).scoped(to: "server")
    #expect(wire.externalData == book.externalData)
}

@Test func legacyAndMalformedRatingsNeverDropTheBook() throws {
    for fields in [
        "", #", "rating":4"#, #", "rating":"old score""#,
        #", "userBookRating":{"rating":"broken"}, "externalData":"invalid""#,
        #", "externalData":[null, "broken"]"#,
    ] {
        let wire = Data((#"{"uuid":"book","title":"Old Silveran""# + fields + "}").utf8)
        let book = try JSONDecoder().decode(StorytellerBookMetadataPayload.self, from: wire).scoped(
            to: "server"
        )
        #expect(book.title == "Old Silveran")
        #expect(book.rating == nil)
        #expect(book.externalData == nil)
    }
    for rating in ["null", "4", "4.5", #""legacy""#, "{}"] {
        let json =
            #"{"id":{"sourceID":"server","uuid":"old"},"title":"First v3 import","rating":\#(rating)}"#
        let book = try JSONDecoder().decode(BookMetadata.self, from: Data(json.utf8))
        #expect(book.uuid == "old")
        #expect(book.externalData == nil)
    }
}

@Test func communityRatingLinksUseIdentifiersAndSafeSourceFallback() throws {
    let row = try JSONDecoder().decode(CommunityRating.self, from: Data(communityRow.utf8))
    let slug = BookIdentifier(
        typeUuid: "type",
        kind: "hardcover-book-slug",
        name: "Slug",
        urlTemplate: nil,
        value: "a-book",
    )
    #expect(row.displayValue == "4.25")
    #expect(
        row.resolvedURL(identifiers: [slug])?.absoluteString == "https://hardcover.app/books/a-book"
    )
    #expect(row.resolvedURL(identifiers: [])?.absoluteString == "https://hardcover.app")
    let unsafe = communityRow.replacingOccurrences(
        of: "https://hardcover.app",
        with: "javascript:alert(1)",
    )
    let unsafeRow = try JSONDecoder().decode(CommunityRating.self, from: Data(unsafe.utf8))
    #expect(unsafeRow.resolvedURL(identifiers: []) == nil)
    let audible = communityRow.replacingOccurrences(of: "hardcover-book-id", with: "audible")
    let audibleRow = try JSONDecoder().decode(CommunityRating.self, from: Data(audible.utf8))
    #expect(
        audibleRow.resolvedURL(identifiers: [])?.absoluteString
            == "https://www.audible.com/pd/Audiobook/123"
    )
}

@Test func goodreadsRatingsOpenTheBookInsteadOfTheHomepage() throws {
    func rating(_ value: String) throws -> CommunityRating {
        let json = """
            {"rating":4.5,"identifierValue":"\(value)","identifierKind":null,
             "sourceName":"Goodreads","sourceUrl":"https://www.goodreads.com"}
            """
        return try JSONDecoder().decode(CommunityRating.self, from: Data(json.utf8))
    }
    let url = "https://www.goodreads.com/book/show/23437156"
    for id in ["23437156", "goodreads:23437156", "\(url)-six-of-crows?ref=search"] {
        let row = try rating(id)
        #expect(row.resolvedURL(identifiers: [])?.absoluteString == url)
    }
    let missing = try rating("")
    #expect(missing.resolvedURL(identifiers: []) == nil)
    let identifier = BookIdentifier(
        typeUuid: "custom",
        kind: nil,
        name: "Goodreads",
        urlTemplate: "https://www.goodreads.com/book/show/{value}",
        value: "23437156",
    )
    #expect(missing.resolvedURL(identifiers: [identifier])?.absoluteString == url)
    let invalid = try rating("https://example.com/book/show/23437156")
    #expect(invalid.resolvedURL(identifiers: []) == nil)
}

@Test func communityImportRequestNeverWritesPersonalOrLegacyRating() throws {
    let request = CommunityRatingImportRequest(sources: [
        CommunityRatingImport(provider: .hardcover, id: "123", slug: "a-book", rating: 4.25),
        CommunityRatingImport(provider: .audnexus, id: "ASIN", region: "uk", rating: 4.5),
    ])
    let object = try #require(
        JSONSerialization.jsonObject(with: JSONEncoder().encode(request)) as? [String: Any]
    )
    #expect((object["fields"] as? [String: Any])?.isEmpty == true)
    #expect(object["rating"] == nil)
    #expect(object["userBookRating"] == nil)
    #expect(object["ratingProviders"] as? [String] == ["hardcover", "audnexus"])
    let sources = try #require(object["sources"] as? [[String: String]])
    #expect(sources[1]["region"] == "uk")
    let identifiers = try #require(object["identifiers"] as? [[String: String]])
    #expect(identifiers.first?["kind"] == "hardcover-book-slug")
}

@MainActor
@Test func communityImportStagesBothProvidersWithoutTouchingPersonalRating() throws {
    let book = try JSONDecoder().decode(
        BookMetadata.self,
        from: Data(#"{"id":{"sourceID":"server","uuid":"book"},"title":"Book","rating":2}"#.utf8),
    )
    let editor = MetadataEditorViewModel()
    editor.books = [MetadataEditorViewModel.EditableBook(from: book)]
    let imports = [
        CommunityRatingImport(provider: .hardcover, id: "123", rating: 4.25),
        CommunityRatingImport(provider: .audnexus, id: "ASIN", rating: 4.5),
    ]
    let details = BookMetadataCandidate(
        title: nil,
        subtitle: nil,
        description: nil,
        releaseDate: nil,
        rating: nil,
        authors: [],
        narrators: [],
        creators: [],
        series: [],
        tags: [],
        editions: [],
        importedCommunityRatings: imports,
    )
    editor.applyImport(details: details, fields: ["communityRatings"], for: book.id)
    #expect(editor.books[0].communityRatingImports == imports)
    #expect(editor.books[0].originalMetadata.rating == 2)
    #expect(editor.books[0].dirtyFields == ["communityRatings"])
    editor.revertFieldToOriginal(field: "communityRatings", for: book.id)
    #expect(editor.books[0].communityRatingImports.isEmpty)
    #expect(!editor.books[0].hasDirtyFields)
}

@Test func communityImportRejectsSilentProviderFailures() throws {
    let row = try JSONDecoder().decode(CommunityRating.self, from: Data(communityRow.utf8))
    let source = CommunityRatingImport(provider: .hardcover, id: "123", rating: 4.25)
    #expect(!source.wasRefreshed(from: [], to: []))
    #expect(!source.wasRefreshed(from: [row], to: [row]))
    #expect(source.wasRefreshed(from: [], to: [row]))
    let refreshed = try JSONDecoder().decode(
        CommunityRating.self,
        from:
            Data(communityRow.replacingOccurrences(of: "12:00:00", with: "12:01:00").utf8),
    )
    #expect(source.wasRefreshed(from: [row], to: [refreshed]))
    let other = CommunityRatingImport(provider: .audnexus, id: "123", rating: 4.25)
    #expect(!other.wasRefreshed(from: [], to: [row]))
    #expect(!CommunityRatingImport(provider: .hardcover, id: "", rating: 4).isValid)
    #expect(!CommunityRatingImport(provider: .hardcover, id: "123", rating: .infinity).isValid)
}

@Test func audibleCommunityLinkUsesFullProductPath() throws {
    let json = communityRow.replacingOccurrences(of: "hardcover-book-id", with: "audible")
        .replacingOccurrences(of: "123", with: "B012BNY8RY")
    let row = try JSONDecoder().decode(CommunityRating.self, from: Data(json.utf8))
    #expect(
        row.resolvedURL(identifiers: [], bookTitle: "Six of Crows")?.absoluteString
            == "https://www.audible.com/pd/Six-of-Crows-Audiobook/B012BNY8RY"
    )
    #expect(
        row.resolvedURL(identifiers: [], bookTitle: "A / Book?")?.absoluteString
            == "https://www.audible.com/pd/A-Book-Audiobook/B012BNY8RY"
    )
}
