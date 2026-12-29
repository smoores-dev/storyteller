// Stand-ins for the ReadiumShared types that `EPUBView.swift` compiles against.
//
// Field names, optionality and equality semantics mirror
// readium/swift-toolkit 3.6.0 `Shared/Publication/Locator.swift`, because
// `EPUBView` compares locators for equality (both `Locator == Locator` and
// `href.isEquivalentTo(_:)`) to decide whether it has to navigate or emit.
import Foundation

// MARK: - URLs

public protocol URLConvertible {
    var anyURL: AnyURL { get }
}

/// `AnyURL` in Readium is a wrapper over a `URL` with relaxed parsing. The
/// harness only needs the string form plus Readium's "same resource" notion:
/// equal after percent-decoding and after dropping a leading slash and any
/// fragment.
public struct AnyURL: URLConvertible, CustomStringConvertible, Hashable {
    public let string: String

    public init(string: String) {
        self.string = string
    }

    public var anyURL: AnyURL { self }
    public var description: String { string }

    public var pathWithoutFragment: String {
        string.split(separator: "#", maxSplits: 1, omittingEmptySubsequences: false)
            .first
            .map(String.init) ?? string
    }

    /// Mirrors `URLProtocol.isEquivalentTo(_:)`.
    public func isEquivalentTo<T: URLConvertible>(_ url: T) -> Bool {
        AnyURL.canonicalPath(from: string) == AnyURL.canonicalPath(from: url.anyURL.string)
    }

    public static func == (lhs: AnyURL, rhs: AnyURL) -> Bool {
        lhs.isEquivalentTo(rhs)
    }

    public func hash(into hasher: inout Hasher) {
        hasher.combine(AnyURL.canonicalPath(from: string))
    }

    private static func canonicalPath(from string: String) -> String {
        let path =
            string.split(separator: "#", maxSplits: 1, omittingEmptySubsequences: false)
            .first
            .map(String.init) ?? string
        let decoded = path.removingPercentEncoding ?? path
        return decoded.hasPrefix("/") ? String(decoded.dropFirst()) : decoded
    }
}

extension String: URLConvertible {
    public var anyURL: AnyURL { AnyURL(string: self) }
}

public struct FileURL: URLConvertible {
    public let url: URL
    public init?(url: URL) {
        self.url = url
    }

    public init?(string: String) {
        guard let url = URL(string: string) else {
            return nil
        }
        self.url = url
    }

    public var anyURL: AnyURL { AnyURL(string: url.absoluteString) }
}

// MARK: - HTTP

/// `Shared/Toolkit/HTTP/HTTPServer.swift`
public protocol HTTPServerAssetRetriever {}

// MARK: - Publication

public struct MediaType: Hashable {
    public let type: String
    public init(_ type: String) {
        self.type = type
    }

    public static let xhtml = MediaType("application/xhtml+xml")
}

public final class Publication {
    public let title: String
    public init(title: String = "Test Book") {
        self.title = title
    }
}

public struct Link: Hashable {
    public var href: AnyURL
    public var mediaType: MediaType

    public init(href: AnyURL, mediaType: MediaType = .xhtml) {
        self.href = href
        self.mediaType = mediaType
    }
}

// MARK: - Locator

public struct Locator: Hashable {
    public var href: AnyURL
    public var mediaType: MediaType
    public var title: String?
    public var locations: Locations
    public var text: Text

    public init(
        href: AnyURL,
        mediaType: MediaType = .xhtml,
        title: String? = nil,
        locations: Locations = Locations(),
        text: Text = Text(),
    ) {
        self.href = href
        self.mediaType = mediaType
        self.title = title
        self.locations = locations
        self.text = text
    }

    public func copy(
        href: ((inout AnyURL) -> Void)? = nil,
        mediaType: ((inout MediaType) -> Void)? = nil,
        title: ((inout String?) -> Void)? = nil,
        locations: ((inout Locations) -> Void)? = nil,
        text: ((inout Text) -> Void)? = nil,
    ) -> Locator {
        var locator = self
        href?(&locator.href)
        mediaType?(&locator.mediaType)
        title?(&locator.title)
        locations?(&locator.locations)
        text?(&locator.text)
        return locator
    }

    public var json: [String: Any] {
        var json: [String: Any] = [
            "href": href.string,
            "type": mediaType.type,
            "locations": locations.json,
        ]
        if let title {
            json["title"] = title
        }
        return json
    }

    public var jsonString: String? {
        guard JSONSerialization.isValidJSONObject(json),
            let data = try? JSONSerialization.data(withJSONObject: json)
        else {
            return nil
        }
        return String(data: data, encoding: .utf8)
    }

    public struct Locations: Hashable {
        public var fragments: [String]
        public var progression: Double?
        public var totalProgression: Double?
        public var position: Int?

        /// Readium keeps `otherLocations` as a JSON dictionary and makes the
        /// struct `Hashable` by comparing the serialized form. Same here.
        private var otherLocationsJSON: String

        public var otherLocations: [String: Any] {
            get {
                guard let data = otherLocationsJSON.data(using: .utf8),
                    let decoded = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
                else {
                    return [:]
                }
                return decoded
            }
            set {
                otherLocationsJSON = Locations.serialize(newValue)
            }
        }

        public init(
            fragments: [String] = [],
            progression: Double? = nil,
            totalProgression: Double? = nil,
            position: Int? = nil,
            otherLocations: [String: Any] = [:],
        ) {
            self.fragments = fragments
            self.progression = progression
            self.totalProgression = totalProgression
            self.position = position
            self.otherLocationsJSON = Locations.serialize(otherLocations)
        }

        private static func serialize(_ otherLocations: [String: Any]) -> String {
            guard JSONSerialization.isValidJSONObject(otherLocations),
                let data = try? JSONSerialization.data(
                    withJSONObject: otherLocations,
                    options: [.sortedKeys],
                )
            else {
                return "{}"
            }
            return String(data: data, encoding: .utf8) ?? "{}"
        }

        public var json: [String: Any] {
            var json = otherLocations
            if !fragments.isEmpty {
                json["fragments"] = fragments
            }
            if let progression {
                json["progression"] = progression
            }
            if let totalProgression {
                json["totalProgression"] = totalProgression
            }
            return json
        }
    }

    public struct Text: Hashable {
        public var after: String?
        public var before: String?
        public var highlight: String?

        public init(after: String? = nil, before: String? = nil, highlight: String? = nil) {
            self.after = after
            self.before = before
            self.highlight = highlight
        }
    }
}

extension Locator.Locations {
    /// `Shared/Publication/Extensions/HTML/Locator+HTML.swift`
    public var cssSelector: String? {
        get { otherLocations["cssSelector"] as? String }
        set {
            var locations = otherLocations
            locations["cssSelector"] = newValue
            otherLocations = locations
        }
    }
}
