import Foundation

public struct CommunityRating: Codable, Hashable, Sendable, Identifiable {
    public let uuid: String
    public let rating: Double?
    public let fetchedAt: String?
    public let identifierValue: String
    public let identifierKind: String?
    public let sourceUuid: String
    public let sourceName: String
    public let sourceUrl: String?
    public let sourceRatingMin: Double?
    public let sourceRatingMax: Double?

    public var id: String { uuid }
    public var displayValue: String? {
        guard let rating, rating.isFinite else { return nil }
        return UserBookRating.format(rating)
    }

    public func resolvedURL(identifiers: [BookIdentifier], bookTitle: String? = nil) -> URL? {
        let slug = identifiers.first { $0.kind == "hardcover-book-slug" }?.value
        let source = sourceName.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let matching = identifiers.first {
            $0.name.lowercased() == source && $0.value == identifierValue
        }
        let identifier = BookIdentifier(
            typeUuid: "",
            kind: identifierKind,
            name: sourceName,
            urlTemplate: matching?.urlTemplate,
            value: identifierValue,
        )
        if source == "goodreads" || identifierKind == "goodreads" {
            let value = identifierValue.trimmingCharacters(in: .whitespacesAndNewlines)
            if identifierKind == "isbn-13", !value.isEmpty {
                return URL(
                    string: "https://www.goodreads.com/search?q="
                        + BookIdentifier.encodeURIComponent(value)
                )
            }
            let bookID =
                value.isEmpty
                ? identifiers.first { $0.name.lowercased() == "goodreads" }?.value : value
            return Self.goodreadsBookURL(bookID)
                ?? Self.goodreadsBookURL(matching?.resolvedURL()?.absoluteString)
                ?? Self.goodreadsBookURL(sourceUrl)
        }
        let url =
            identifier.resolvedURL(hardcoverSlug: slug, bookTitle: bookTitle)
            ?? sourceUrl.flatMap(URL.init(string:))
        guard let url, ["https", "http"].contains(url.scheme?.lowercased() ?? "") else {
            return nil
        }
        return url
    }

    private static func goodreadsBookURL(_ value: String?) -> URL? {
        guard let value else { return nil }
        let pattern =
            #"^(?:https?://(?:www\.)?goodreads\.com/book/show/|goodreads:)?([0-9]+)(?:[.\-/?#].*)?$"#
        guard
            let range = value.range(of: pattern, options: [.regularExpression, .caseInsensitive]),
            let digits = value[range].range(of: #"[0-9]+"#, options: .regularExpression)
        else { return nil }
        return URL(string: "https://www.goodreads.com/book/show/\(value[digits])")
    }

    private enum CodingKeys: String, CodingKey {
        case uuid, rating, fetchedAt, identifierValue, identifierKind
        case sourceUuid, sourceName, sourceUrl, sourceRatingMin, sourceRatingMax
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        sourceUuid = container.decodeLenient(String.self, forKey: .sourceUuid) ?? ""
        sourceName = container.decodeLenient(String.self, forKey: .sourceName) ?? "Community"
        identifierValue = container.decodeLenient(String.self, forKey: .identifierValue) ?? ""
        identifierKind = container.decodeLenient(String.self, forKey: .identifierKind)
        uuid =
            container.decodeLenient(String.self, forKey: .uuid)
            ?? "\(sourceUuid):\(identifierKind ?? ""):\(identifierValue)"
        rating = container.decodeLenient(Double.self, forKey: .rating)
        fetchedAt = container.decodeLenient(String.self, forKey: .fetchedAt)
        sourceUrl = container.decodeLenient(String.self, forKey: .sourceUrl)
        sourceRatingMin = container.decodeLenient(Double.self, forKey: .sourceRatingMin)
        sourceRatingMax = container.decodeLenient(Double.self, forKey: .sourceRatingMax)
    }
}

public struct CommunityRatingImport: Codable, Hashable, Sendable {
    public let provider: BookMetadataProvider
    public let id: String
    public let region: String?
    public let slug: String?
    public let rating: Double

    public init(
        provider: BookMetadataProvider,
        id: String,
        region: String? = nil,
        slug: String? = nil,
        rating: Double,
    ) {
        self.provider = provider
        self.id = id
        self.region = region
        self.slug = slug
        self.rating = rating
    }

    public var sourceName: String { provider == .hardcover ? "Hardcover" : "Audible" }
    public var identifierKind: String { provider == .hardcover ? "hardcover-book-id" : "audible" }
    public var isValid: Bool {
        !id.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && rating.isFinite
            && (0...5).contains(rating)
    }

    public func wasRefreshed(from old: [CommunityRating], to updated: [CommunityRating]) -> Bool {
        updated.contains { row in
            matches(row) && row.fetchedAt != nil
                && !old.contains { $0.uuid == row.uuid && $0.fetchedAt == row.fetchedAt }
        }
    }

    public func matches(_ row: CommunityRating) -> Bool {
        row.identifierKind == identifierKind && row.identifierValue == id && row.displayValue != nil
    }
}

public struct CommunityRatingImportRequest: Encodable, Sendable {
    public let sources: [CommunityRatingImport]

    public init(sources: [CommunityRatingImport]) { self.sources = sources }

    private enum CodingKeys: String, CodingKey {
        case fields, sources, identifiers, ratingProviders
    }

    public func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode([String: String](), forKey: .fields)
        try container.encode(
            sources.map { source in
                var value = ["provider": source.provider.rawValue, "id": source.id]
                value["region"] = source.region
                return value
            },
            forKey: .sources,
        )
        try container.encode(
            sources.compactMap { source -> [String: String]? in
                guard source.provider == .hardcover, let slug = source.slug, !slug.isEmpty else {
                    return nil
                }
                return [
                    "provider": source.provider.rawValue, "kind": "hardcover-book-slug",
                    "value": slug,
                ]
            },
            forKey: .identifiers,
        )
        try container.encode(sources.map(\.provider), forKey: .ratingProviders)
    }
}
