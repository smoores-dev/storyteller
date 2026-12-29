import Foundation
import Testing

@testable import StorytellerKit

private func decode<T: Decodable>(_ type: T.Type, from json: String) throws -> T {
    try JSONDecoder().decode(T.self, from: Data(json.utf8))
}

private func encodeToJSONObject(_ value: some Encodable) throws -> [String: Any] {
    let data = try JSONEncoder().encode(value)
    let object = try JSONSerialization.jsonObject(with: data) as? [String: Any]
    return try #require(object)
}

@Test func shelfDecodesFullPayload() throws {
    let json = """
        {
          "uuid": "shelf-1",
          "userId": "u-1",
          "name": "Space Operas",
          "description": "Big ships",
          "filter": {
            "and": [
              { "field": "tag", "operator": "is", "value": "sci_fi" }
            ]
          },
          "orderBy": "position",
          "orderDirection": "asc",
          "limitCount": 25,
          "icon": "rocket",
          "color": "#a1b2c3",
          "createdAt": "2026-06-30 09:00:00",
          "updatedAt": "2026-07-01 10:00:00",
          "books": [
            { "bookUuid": "b-1", "position": 0 },
            { "bookUuid": "b-2", "position": 1 }
          ]
        }
        """
    let shelf = try decode(UserShelf.self, from: json)
    #expect(shelf.uuid == "shelf-1")
    #expect(shelf.name == "Space Operas")
    #expect(shelf.description == "Big ships")
    #expect(shelf.orderBy == "position")
    #expect(shelf.orderDirection == "asc")
    #expect(shelf.limitCount == 25)
    #expect(shelf.icon == "rocket")
    #expect(shelf.color == "#a1b2c3")
    #expect(
        shelf.books == [
            UserShelfBook(bookUuid: "b-1", position: 0),
            UserShelfBook(bookUuid: "b-2", position: 1),
        ]
    )

    let condition = try #require(
        shelf.filter?.objectValue?["and"]?.arrayValue?.first?.objectValue
    )
    #expect(condition["value"] == .string("sci_fi"))
}

@Test func shelfDecodesMinimalPayloadWithDefaults() throws {
    let json = """
        {
          "uuid": "shelf-2",
          "name": "Bare",
          "description": null,
          "filter": null,
          "limitCount": null,
          "icon": null,
          "color": null
        }
        """
    let shelf = try decode(UserShelf.self, from: json)
    #expect(shelf.uuid == "shelf-2")
    #expect(shelf.description == nil)
    #expect(shelf.filter == nil)
    #expect(shelf.orderBy == "createdAt")
    #expect(shelf.orderDirection == "desc")
    #expect(shelf.limitCount == nil)
    #expect(shelf.books.isEmpty)
}

@Test func shelfUpdatePayloadEncodesPatchSemantics() throws {
    var payload = UserShelfUpdatePayload()
    payload.name = "Renamed"
    payload.description = .null
    payload.books = ["b-1", "b-2"]
    let object = try encodeToJSONObject(payload)
    #expect(object.keys.sorted() == ["books", "description", "name"])
    #expect(object["description"] is NSNull)
    #expect(object["books"] as? [String] == ["b-1", "b-2"])
}

@Test func staticShelfMembershipPreservesUnrelatedBooksAndOrder() throws {
    let shelf = try decode(
        UserShelf.self,
        from: """
            {"uuid":"s","name":"Mine","filter":null,"books":[
              {"bookUuid":"c","position":2},{"bookUuid":"a","position":0},
              {"bookUuid":"b","position":1}]}
            """,
    )
    #expect(shelf.isStatic)
    #expect(shelf.updatingMembership(["b", "d", "d"], removing: false) == ["a", "b", "c", "d"])
    #expect(shelf.updatingMembership(["b", "missing"], removing: true) == ["a", "c"])
    #expect(shelf.updatingMembership([], removing: true) == ["a", "b", "c"])
}

@Test func smartServerShelvesAreNotManualShelves() throws {
    let shelf = try decode(
        UserShelf.self,
        from: """
            {"uuid":"s","name":"Filtered","filter":{"and":[]},"books":[]}
            """,
    )
    #expect(!shelf.isStatic)
}

@Test func staticShelfRejectsCrossSourceBooksBeforeWriting() async throws {
    do {
        _ = try await StaticShelfService.save(
            sourceID: "server-a",
            name: "Mine",
            description: "",
            bookIDs: [BookID(sourceID: "server-b", uuid: "same-uuid")],
        )
        Issue.record("Cross-source membership must be rejected")
    } catch StaticShelfService.Failure.invalidSource {}
    do {
        try await StaticShelfService.setMembership(
            uuid: "shelf",
            sourceID: "server-a",
            bookIDs: [BookID(sourceID: "server-b", uuid: "same-uuid")],
            included: true,
        )
        Issue.record("Cross-source membership must be rejected")
    } catch StaticShelfService.Failure.invalidSource {}
}

@Test func staticShelfRejectsEmptyNamesBeforeWriting() async throws {
    do {
        _ = try await StaticShelfService.save(sourceID: "server-a", name: "  \n ", description: "")
        Issue.record("Whitespace-only shelf names must be rejected")
    } catch StaticShelfService.Failure.invalidName {}
}

@Test func staticShelfReorderingPreservesMembershipAndClampsEdges() throws {
    let shelf = try decode(
        UserShelf.self,
        from: """
            {"uuid":"s","name":"Mine","books":[
              {"bookUuid":"a","position":0},{"bookUuid":"b","position":1},
              {"bookUuid":"c","position":2}]}
            """,
    )
    #expect(shelf.movingBook("b", by: -1) == ["b", "a", "c"])
    #expect(shelf.movingBook("a", by: -1) == ["a", "b", "c"])
    #expect(shelf.movingBook("c", by: 1) == ["a", "b", "c"])
    #expect(shelf.movingBook("missing", by: 1) == ["a", "b", "c"])
}

@Test func staticShelfUsesExplicitPositionsWithoutExposingInvisibleBooks() throws {
    let shelf = try decode(
        UserShelf.self,
        from: """
            {"uuid":"s","name":"Mine","orderBy":"position","orderDirection":"asc","books":[
              {"bookUuid":"c","position":0},{"bookUuid":"a","position":1},
              {"bookUuid":"hidden","position":2},{"bookUuid":"b","position":3}]}
            """,
    )
    #expect(shelf.orderedVisibleBookUUIDs(["a", "b", "c"]) == ["c", "a", "b"])
    #expect(shelf.orderedVisibleBookUUIDs([]).isEmpty)
}
