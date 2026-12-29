import Foundation

// Range-based resume for platforms without Apple's background sessions and resume
// data (swift-corelibs-foundation: Android, Linux, Windows). The bytes received so
// far live in FilesystemActor.partialDownloadURL(for:), and this blob is stored as
// the record's resume data so the rest of DownloadManager treats it like Apple's.

struct PartialDownloadResumeData: Codable, Equatable, Sendable {
    static let currentVersion = 1

    var version: Int = Self.currentVersion
    /// The strong ETag, or the Last-Modified date, sent back in If-Range.
    var validator: String

    init(validator: String) {
        self.validator = validator
    }

    func encoded() -> Data? {
        try? JSONEncoder().encode(self)
    }

    static func decode(_ data: Data) -> PartialDownloadResumeData? {
        guard let decoded = try? JSONDecoder().decode(Self.self, from: data),
            decoded.version == currentVersion,
            !decoded.validator.isEmpty
        else { return nil }
        return decoded
    }

    /// A weak ETag can't be used in If-Range, so fall back to Last-Modified.
    static func validator(etag: String?, lastModified: String?) -> String? {
        if let etag, !etag.isEmpty, !etag.hasPrefix("W/") {
            return etag
        }
        if let lastModified, !lastModified.isEmpty {
            return lastModified
        }
        return nil
    }
}

struct ContentRange: Equatable, Sendable {
    let start: Int64
    let end: Int64
    let total: Int64?

    /// Parses `bytes <start>-<end>/<total or *>`.
    init?(_ header: String) {
        let trimmed = header.trimmingCharacters(in: .whitespaces)
        guard trimmed.lowercased().hasPrefix("bytes ") else { return nil }
        let spec = trimmed.dropFirst("bytes ".count).trimmingCharacters(in: .whitespaces)

        let rangeAndTotal = spec.split(separator: "/", omittingEmptySubsequences: false)
        guard rangeAndTotal.count == 2 else { return nil }

        let bounds = rangeAndTotal[0].split(separator: "-", omittingEmptySubsequences: false)
        guard bounds.count == 2,
            let start = Int64(bounds[0].trimmingCharacters(in: .whitespaces)),
            let end = Int64(bounds[1].trimmingCharacters(in: .whitespaces)),
            start >= 0, end >= start
        else { return nil }

        let totalText = rangeAndTotal[1].trimmingCharacters(in: .whitespaces)
        let total: Int64?
        if totalText == "*" {
            total = nil
        } else {
            guard let parsed = Int64(totalText), parsed > end else { return nil }
            total = parsed
        }

        self.start = start
        self.end = end
        self.total = total
    }
}

enum PartialDownloadPlan: Equatable, Sendable {
    /// Keep the bytes on disk and append the body.
    case append(total: Int64?)
    /// The server sent the whole file: truncate and write from zero.
    case restart(total: Int64?)
    case httpError(Int)

    static func resolve(
        statusCode: Int,
        contentRange: String?,
        contentLength: Int64?,
        requestedOffset: Int64,
    ) -> PartialDownloadPlan {
        let length = contentLength.flatMap { $0 >= 0 ? $0 : nil }

        if statusCode == 206 {
            guard requestedOffset > 0,
                let contentRange,
                let range = ContentRange(contentRange),
                range.start == requestedOffset
            else { return .httpError(statusCode) }
            return .append(total: range.total ?? length.map { requestedOffset + $0 })
        }

        if (200...299).contains(statusCode) {
            return .restart(total: length.flatMap { $0 > 0 ? $0 : nil })
        }

        return .httpError(statusCode)
    }
}
