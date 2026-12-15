import Foundation
import Testing

@testable import StorytellerKit

@Test func clearingStatusEncodesExplicitNull() throws {
    let payload = StorytellerBookStatusUpdate(books: ["book-a", "book-b"], status: nil)
    let object = try #require(
        JSONSerialization.jsonObject(with: JSONEncoder().encode(payload)) as? [String: Any]
    )
    #expect(object["books"] as? [String] == ["book-a", "book-b"])
    #expect(object["status"] is NSNull)
    #expect(object.keys.sorted() == ["books", "status"])
}

@Test func settingStatusSendsItsUUID() throws {
    let payload = StorytellerBookStatusUpdate(books: ["book"], status: "reading-uuid")
    let object = try #require(
        JSONSerialization.jsonObject(with: JSONEncoder().encode(payload)) as? [String: Any]
    )
    #expect(object["status"] as? String == "reading-uuid")
}

@Test func statusUsesServerLabelWithoutChangingItsIdentity() throws {
    let status = try JSONDecoder().decode(
        BookStatus.self,
        from: Data(
            #"{"uuid":"reading-uuid","name":"Reading","label":"In progress"}"#.utf8
        ),
    )
    #expect(status.displayLabel == "In progress")
    #expect(status.name == "Reading")
    #expect(status.uuid == "reading-uuid")
    let legacy = try JSONDecoder().decode(BookStatus.self, from: Data(#"{"name":"Reading"}"#.utf8))
    #expect(legacy.displayLabel == "Reading")
    let restored = try JSONDecoder().decode(BookStatus.self, from: JSONEncoder().encode(status))
    #expect(restored == status)
}

@Test func clearedServerStatusDecodesAsNone() throws {
    let book = try JSONDecoder().decode(
        StorytellerBookMetadataPayload.self,
        from: Data(
            #"{"uuid":"book","title":"Book","status":null}"#.utf8
        ),
    ).scoped(to: "server")
    #expect(book.status == nil)
}
