import Foundation

public enum StaticShelfService {
    public enum Failure: LocalizedError {
        case unavailable, invalidName, invalidSource, notStatic, saveFailed
        public var errorDescription: String? {
            switch self {
                case .unavailable:
                    return "Could not load shelves. Check your connection and server support."
                case .invalidName: return "Enter a shelf name."
                case .invalidSource: return "Select books from the shelf's server."
                case .notStatic:
                    return "This shelf is no longer a static shelf. Refresh and try again."
                case .saveFailed: return "Could not save the shelf. Please try again."
            }
        }
    }

    public static func list(sourceID: BookSourceID) async throws -> [UserShelf] {
        guard let shelves = await BookServiceActor.shared.fetchShelves(sourceID: sourceID) else {
            throw Failure.unavailable
        }
        return shelves.filter(\.isStatic).sorted {
            $0.name.localizedStandardCompare($1.name) == .orderedAscending
        }
    }

    public static func save(
        sourceID: BookSourceID,
        uuid: String? = nil,
        name: String,
        description: String,
        bookIDs: [BookID] = [],
        orderBy: String? = nil,
        orderDirection: String? = nil,
    ) async throws -> UserShelf {
        let name = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { throw Failure.invalidName }
        guard bookIDs.allSatisfy({ $0.sourceID == sourceID }) else { throw Failure.invalidSource }
        let result: UserShelf?
        if let uuid {
            try await requireStatic(uuid: uuid, sourceID: sourceID)
            var payload = UserShelfUpdatePayload()
            payload.name = name
            payload.description = description.isEmpty ? .null : .value(description)
            payload.orderBy = orderBy
            payload.orderDirection = orderDirection
            result = await BookServiceActor.shared.updateShelf(
                uuid: uuid,
                with: payload,
                sourceID: sourceID,
            )
        } else {
            var payload = UserShelfCreatePayload(name: name)
            payload.description = description.isEmpty ? nil : description
            payload.books = Array(Set(bookIDs.map(\.uuid))).sorted()
            payload.orderBy = orderBy ?? "position"
            payload.orderDirection = orderDirection ?? "asc"
            result = await BookServiceActor.shared.createShelf(payload, sourceID: sourceID)
        }
        guard let result else { throw Failure.saveFailed }
        return result
    }

    public static func setMembership(
        uuid: String,
        sourceID: BookSourceID,
        bookIDs: [BookID],
        included: Bool,
    ) async throws {
        guard bookIDs.allSatisfy({ $0.sourceID == sourceID }) else { throw Failure.invalidSource }
        let success: Bool
        if included {
            success = await BookServiceActor.shared.addBooksToShelf(
                uuid: uuid,
                bookUUIDs: bookIDs.map(\.uuid),
                sourceID: sourceID,
            )
        } else {
            success = await BookServiceActor.shared.removeBooksFromShelf(
                uuid: uuid,
                bookUUIDs: bookIDs.map(\.uuid),
                sourceID: sourceID,
            )
        }
        guard success else { throw Failure.saveFailed }
    }

    public static func moveBook(
        uuid: String,
        sourceID: BookSourceID,
        bookID: BookID,
        by offset: Int,
    )
        async throws
    {
        guard bookID.sourceID == sourceID else { throw Failure.invalidSource }
        guard let shelf = await BookServiceActor.shared.fetchShelf(uuid: uuid, sourceID: sourceID),
            shelf.isStatic
        else {
            throw Failure.unavailable
        }
        var payload = UserShelfUpdatePayload()
        payload.books = shelf.movingBook(bookID.uuid, by: offset)
        payload.orderBy = "position"
        payload.orderDirection = "asc"
        guard
            await BookServiceActor.shared.updateShelf(
                uuid: uuid,
                with: payload,
                sourceID: sourceID,
            )
                != nil
        else {
            throw Failure.saveFailed
        }
    }

    public static func delete(uuid: String, sourceID: BookSourceID) async throws {
        try await requireStatic(uuid: uuid, sourceID: sourceID)
        guard await BookServiceActor.shared.deleteShelf(uuid: uuid, sourceID: sourceID) else {
            throw Failure.saveFailed
        }
    }

    private static func requireStatic(uuid: String, sourceID: BookSourceID) async throws {
        guard let shelf = await BookServiceActor.shared.fetchShelf(uuid: uuid, sourceID: sourceID)
        else {
            throw Failure.unavailable
        }
        guard shelf.isStatic else { throw Failure.notStatic }
    }
}
