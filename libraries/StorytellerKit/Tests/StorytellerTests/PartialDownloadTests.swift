import Foundation
import Testing

@testable import StorytellerKit

struct PartialDownloadTests {
    // MARK: Content-Range

    @Test func parsesContentRangeWithTotal() throws {
        let range = try #require(ContentRange("bytes 100-999/1000"))
        #expect(range.start == 100)
        #expect(range.end == 999)
        #expect(range.total == 1000)
    }

    @Test func parsesContentRangeWithUnknownTotal() throws {
        let range = try #require(ContentRange("bytes 5-9/*"))
        #expect(range.start == 5)
        #expect(range.total == nil)
    }

    @Test(arguments: [
        "", "bytes", "bytes */1000", "items 0-1/2", "bytes 10-5/100", "bytes 0-99/50",
        "bytes a-b/c",
    ])
    func rejectsMalformedContentRange(_ header: String) {
        #expect(ContentRange(header) == nil)
    }

    // MARK: Plan

    @Test func appendsWhenServerHonoursRange() {
        let plan = PartialDownloadPlan.resolve(
            statusCode: 206,
            contentRange: "bytes 500-1499/1500",
            contentLength: 1000,
            requestedOffset: 500,
        )
        #expect(plan == .append(total: 1500))
    }

    @Test func appendFallsBackToContentLengthForTotal() {
        let plan = PartialDownloadPlan.resolve(
            statusCode: 206,
            contentRange: "bytes 500-1499/*",
            contentLength: 1000,
            requestedOffset: 500,
        )
        #expect(plan == .append(total: 1500))
    }

    @Test func rejectsRangeStartingElsewhere() {
        let plan = PartialDownloadPlan.resolve(
            statusCode: 206,
            contentRange: "bytes 0-1499/1500",
            contentLength: 1500,
            requestedOffset: 500,
        )
        #expect(plan == .httpError(206))
    }

    @Test func rejectsPartialResponseWithoutContentRange() {
        let plan = PartialDownloadPlan.resolve(
            statusCode: 206,
            contentRange: nil,
            contentLength: 1000,
            requestedOffset: 500,
        )
        #expect(plan == .httpError(206))
    }

    @Test func rejectsUnrequestedPartialResponse() {
        let plan = PartialDownloadPlan.resolve(
            statusCode: 206,
            contentRange: "bytes 0-99/1500",
            contentLength: 100,
            requestedOffset: 0,
        )
        #expect(plan == .httpError(206))
    }

    @Test func restartsWhenServerSendsWholeFile() {
        // If-Range didn't match (the file changed), or the server ignores Range.
        let plan = PartialDownloadPlan.resolve(
            statusCode: 200,
            contentRange: nil,
            contentLength: 1500,
            requestedOffset: 500,
        )
        #expect(plan == .restart(total: 1500))
    }

    @Test func restartWithUnknownLength() {
        let plan = PartialDownloadPlan.resolve(
            statusCode: 200,
            contentRange: nil,
            contentLength: -1,
            requestedOffset: 0,
        )
        #expect(plan == .restart(total: nil))
    }

    @Test(arguments: [401, 403, 404, 416, 500])
    func reportsHTTPErrors(_ status: Int) {
        let plan = PartialDownloadPlan.resolve(
            statusCode: status,
            contentRange: status == 416 ? "bytes */1500" : nil,
            contentLength: 0,
            requestedOffset: 1500,
        )
        #expect(plan == .httpError(status))
    }

    // MARK: Resume blob

    @Test func resumeDataRoundTrips() throws {
        let data = try #require(PartialDownloadResumeData(validator: "\"abc\"").encoded())
        #expect(PartialDownloadResumeData.decode(data)?.validator == "\"abc\"")
    }

    @Test func ignoresForeignResumeData() {
        #expect(PartialDownloadResumeData.decode(Data("bplist00".utf8)) == nil)
        #expect(PartialDownloadResumeData.decode(Data(#"{"version":99,"validator":"x"}"#.utf8)) == nil)
    }

    @Test func prefersStrongETagForValidator() {
        #expect(
            PartialDownloadResumeData.validator(etag: "\"abc\"", lastModified: "Mon") == "\"abc\""
        )
        #expect(PartialDownloadResumeData.validator(etag: "W/\"abc\"", lastModified: "Mon") == "Mon")
        #expect(PartialDownloadResumeData.validator(etag: nil, lastModified: nil) == nil)
    }
}

struct DownloadRecordAutoRetryTests {
    private func record(_ state: DownloadState, retries: Int = 0) -> DownloadRecord {
        var record = DownloadRecord(
            bookID: BookID(sourceID: BookSourceID("src"), uuid: "book-1"),
            category: .audio,
            bookTitle: "Book",
            format: .audiobook,
        )
        record.state = state
        record.retryCount = retries
        return record
    }

    @Test func activeRecordsAreNotRetried() {
        #expect(!record(.queued).willAutoRetry)
        #expect(!record(.downloading(progress: 0.5)).willAutoRetry)
        #expect(!record(.importing).willAutoRetry)
        #expect(!record(.completed).willAutoRetry)
    }

    @Test func pausedRecordsAreRetried() {
        #expect(record(.paused(hasResumeData: true)).willAutoRetry)
    }

    @Test func failedRecordsAreRetriedUntilBudgetIsSpent() {
        let failed = DownloadState.failed(error: "x", hasResumeData: true)
        #expect(record(failed, retries: DownloadRecord.maxAutoRetries - 1).willAutoRetry)
        #expect(!record(failed, retries: DownloadRecord.maxAutoRetries).willAutoRetry)
    }
}
