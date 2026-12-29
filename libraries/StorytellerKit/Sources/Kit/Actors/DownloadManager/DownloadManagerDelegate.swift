import Foundation

#if canImport(CoreFoundation)
import CoreFoundation
#endif
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

final class DownloadManagerDelegate: NSObject, URLSessionDownloadDelegate, URLSessionDataDelegate,
    @unchecked Sendable
{
    private let queue = DispatchQueue(label: "dev.smoores.storyteller.download-manager-delegate")
    private var taskToDownloadId: [Int: String] = [:]
    private var lastProgressTime: [Int: TimeInterval] = [:]
    // Range-resumable data tasks (platforms without Apple's resume data), keyed by
    // taskIdentifier. Only touched on `queue`.
    private var partialTransfers: [Int: PartialTransfer] = [:]
    // Tasks DownloadManager has taken over (paused or replaced); their remaining
    // callbacks are dropped.
    private var detachedTasks: Set<Int> = []

    private struct PartialTransfer {
        let fileURL: URL
        let requestedOffset: Int64
        var handle: FileHandle?
        var opened = false
        var offset: Int64 = 0
        var written: Int64 = 0
        var total: Int64?
        var validator: String?
        var rejectedStatus: Int?
        var failure: Error?

        var resumeData: Data? {
            validator.flatMap { PartialDownloadResumeData(validator: $0).encoded() }
        }
    }

    func registerTask(_ task: URLSessionTask, downloadId: String) {
        queue.sync {
            taskToDownloadId[task.taskIdentifier] = downloadId
        }
    }

    /// Registers a data task that writes into `fileURL`. `requestedOffset` is the
    /// size of the file when the request asked for `Range: bytes=<offset>-`, or 0.
    func registerPartialTask(
        _ task: URLSessionDataTask,
        downloadId: String,
        fileURL: URL,
        requestedOffset: Int64,
    ) {
        queue.sync {
            taskToDownloadId[task.taskIdentifier] = downloadId
            partialTransfers[task.taskIdentifier] = PartialTransfer(
                fileURL: fileURL,
                requestedOffset: requestedOffset,
            )
        }
    }

    /// Stops writing for a task DownloadManager is about to cancel, and returns
    /// the resume blob for a Range-resumable task (nil for download tasks or
    /// before the server sent a validator). Later callbacks for the task are dropped.
    func detach(_ task: URLSessionTask) -> Data? {
        queue.sync {
            detachedTasks.insert(task.taskIdentifier)
            lastProgressTime.removeValue(forKey: task.taskIdentifier)
            taskToDownloadId.removeValue(forKey: task.taskIdentifier)
            guard var transfer = partialTransfers.removeValue(forKey: task.taskIdentifier) else {
                return nil
            }
            Self.closeHandle(&transfer)
            return transfer.resumeData
        }
    }

    func downloadId(for task: URLSessionTask) -> String? {
        queue.sync {
            if detachedTasks.contains(task.taskIdentifier) { return nil }
            return taskToDownloadId[task.taskIdentifier] ?? task.taskDescription
        }
    }

    func removeTask(_ task: URLSessionTask) -> String? {
        queue.sync {
            lastProgressTime.removeValue(forKey: task.taskIdentifier)
            if detachedTasks.remove(task.taskIdentifier) != nil {
                taskToDownloadId.removeValue(forKey: task.taskIdentifier)
                return nil
            }
            return taskToDownloadId.removeValue(forKey: task.taskIdentifier) ?? task.taskDescription
        }
    }

    private func shouldEmitProgress(for task: URLSessionTask) -> Bool {
        let now = Date().timeIntervalSinceReferenceDate
        return queue.sync {
            let last = lastProgressTime[task.taskIdentifier] ?? 0
            if now - last >= 0.1 {
                lastProgressTime[task.taskIdentifier] = now
                return true
            }
            return false
        }
    }

    // MARK: - Download tasks (Apple platforms)

    func urlSession(
        _ session: URLSession,
        downloadTask: URLSessionDownloadTask,
        didWriteData bytesWritten: Int64,
        totalBytesWritten: Int64,
        totalBytesExpectedToWrite: Int64,
    ) {
        guard let id = downloadId(for: downloadTask) else { return }
        guard shouldEmitProgress(for: downloadTask) else { return }

        let progress: Double =
            totalBytesExpectedToWrite > 0
            ? Double(totalBytesWritten) / Double(totalBytesExpectedToWrite)
            : 0

        Task {
            await DownloadManager.shared.handleProgress(
                downloadId: id,
                receivedBytes: totalBytesWritten,
                expectedBytes: totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : nil,
                progress: progress,
            )
        }
    }

    func urlSession(
        _ session: URLSession,
        downloadTask: URLSessionDownloadTask,
        didFinishDownloadingTo location: URL,
    ) {
        guard let id = removeTask(downloadTask) else { return }

        if let httpResponse = downloadTask.response as? HTTPURLResponse,
            !(200...299).contains(httpResponse.statusCode)
        {
            try? FileManager.default.removeItem(at: location)
            let statusCode = httpResponse.statusCode
            Task {
                await DownloadManager.shared.handleHTTPError(
                    downloadId: id,
                    statusCode: statusCode,
                )
            }
            return
        }

        Self.handOff(downloadedFile: location, downloadId: id)
    }

    // MARK: - Range-resumable data tasks (swift-corelibs-foundation)

    func urlSession(
        _ session: URLSession,
        dataTask: URLSessionDataTask,
        didReceive response: URLResponse,
        completionHandler: @escaping (URLSession.ResponseDisposition) -> Void,
    ) {
        let httpURLResponse = response as? HTTPURLResponse
        let statusCode = httpURLResponse?.statusCode ?? 200

        let plan = PartialDownloadPlan.resolve(
            statusCode: statusCode,
            contentRange: httpURLResponse?.value(forHTTPHeaderField: "Content-Range"),
            contentLength: response.expectedContentLength,
            requestedOffset: queue.sync { partialTransfers[dataTask.taskIdentifier]?.requestedOffset }
                ?? 0,
        )
        let validator = PartialDownloadResumeData.validator(
            etag: httpURLResponse?.value(forHTTPHeaderField: "ETag"),
            lastModified: httpURLResponse?.value(forHTTPHeaderField: "Last-Modified"),
        )

        let (opened, resumeData): (Bool, Data?) = queue.sync {
            guard var transfer = partialTransfers[dataTask.taskIdentifier] else {
                return (false, nil)
            }
            do {
                switch plan {
                    case .append(let total):
                        let handle = try Self.openForWriting(transfer.fileURL)
                        transfer.offset = Int64(try handle.seekToEnd())
                        transfer.handle = handle
                        transfer.total = total
                    case .restart(let total):
                        let handle = try Self.openForWriting(transfer.fileURL)
                        try handle.truncate(atOffset: 0)
                        transfer.offset = 0
                        transfer.handle = handle
                        transfer.total = total
                    case .httpError(let status):
                        transfer.rejectedStatus = status
                }
            } catch {
                transfer.failure = error
            }
            transfer.validator = validator
            transfer.opened = transfer.handle != nil
            partialTransfers[dataTask.taskIdentifier] = transfer
            return (transfer.opened, transfer.resumeData)
        }

        guard opened else {
            // HTTP error or an unwritable file: stop the transfer. corelibs ignores
            // the disposition, so cancel explicitly; didCompleteWithError reports it.
            completionHandler(.cancel)
            dataTask.cancel()
            return
        }

        completionHandler(.allow)

        // Save the validator now: if the process dies mid-transfer there's no
        // didCompleteWithError, and the next launch needs it to send If-Range.
        if let resumeData, let id = downloadId(for: dataTask) {
            Task {
                await DownloadManager.shared.handlePartialResumeData(
                    downloadId: id,
                    resumeData: resumeData,
                )
            }
        }
    }

    func urlSession(
        _ session: URLSession,
        dataTask: URLSessionDataTask,
        didReceive data: Data,
    ) {
        var writeFailed = false
        let progress: (received: Int64, total: Int64?)? = queue.sync {
            guard var transfer = partialTransfers[dataTask.taskIdentifier],
                let handle = transfer.handle
            else { return nil }
            do {
                try handle.write(contentsOf: data)
                transfer.written += Int64(data.count)
            } catch {
                transfer.failure = error
                Self.closeHandle(&transfer)
                partialTransfers[dataTask.taskIdentifier] = transfer
                writeFailed = true
                return nil
            }
            partialTransfers[dataTask.taskIdentifier] = transfer
            return (transfer.offset + transfer.written, transfer.total)
        }

        if writeFailed {
            dataTask.cancel()
            return
        }
        guard let progress,
            let id = downloadId(for: dataTask),
            shouldEmitProgress(for: dataTask)
        else { return }

        let fraction: Double =
            if let total = progress.total, total > 0 {
                Double(progress.received) / Double(total)
            } else {
                0
            }

        Task {
            await DownloadManager.shared.handleProgress(
                downloadId: id,
                receivedBytes: progress.received,
                expectedBytes: progress.total,
                progress: fraction,
            )
        }
    }

    private func completePartialTransfer(_ task: URLSessionTask, error: Error?) -> Bool {
        let transfer: PartialTransfer? = queue.sync {
            guard var transfer = partialTransfers.removeValue(forKey: task.taskIdentifier) else {
                return nil
            }
            Self.closeHandle(&transfer)
            return transfer
        }
        guard let transfer else { return false }
        guard let id = removeTask(task) else { return true }

        if let status = transfer.rejectedStatus {
            Task {
                await DownloadManager.shared.handleHTTPError(downloadId: id, statusCode: status)
            }
            return true
        }

        let failure: Error? =
            transfer.failure ?? error
            ?? {
                // A clean finish must have delivered the whole body.
                guard transfer.opened else {
                    return URLError(.badServerResponse)
                }
                if let total = transfer.total, transfer.offset + transfer.written < total {
                    return URLError(.networkConnectionLost)
                }
                return nil
            }()

        if let failure {
            Task {
                await DownloadManager.shared.handleFailure(
                    downloadId: id,
                    error: failure,
                    resumeData: transfer.resumeData,
                )
            }
            return true
        }

        Self.handOff(downloadedFile: transfer.fileURL, downloadId: id)
        return true
    }

    // MARK: - Shared

    func urlSession(
        _ session: URLSession,
        task: URLSessionTask,
        didCompleteWithError error: Error?,
    ) {
        if completePartialTransfer(task, error: error) { return }

        guard let error else { return }
        guard let id = removeTask(task) else { return }

        #if !canImport(Darwin)
        // Download tasks carry no resume data in swift-corelibs-foundation; these
        // platforms resume with Range through the data-task path above instead.
        let resumeData: Data? = nil
        #else
        let resumeData = (error as NSError).userInfo[NSURLSessionDownloadTaskResumeData] as? Data
        #endif

        Task {
            await DownloadManager.shared.handleFailure(
                downloadId: id,
                error: error,
                resumeData: resumeData,
            )
        }
    }

    func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
        debugLog("[DownloadManager] Background session finished events")
        Task {
            await DownloadManager.shared.handleBackgroundSessionFinished()
        }
    }

    /// Moves a finished file somewhere DownloadManager owns and starts the import.
    private static func handOff(downloadedFile location: URL, downloadId id: String) {
        let fm = FileManager.default
        let persistentURL = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)

        do {
            if fm.fileExists(atPath: persistentURL.path) {
                try fm.removeItem(at: persistentURL)
            }
            try fm.moveItem(at: location, to: persistentURL)
        } catch {
            debugLog("[DownloadManager] Failed to move downloaded file: \(error)")
            Task {
                await DownloadManager.shared.handleFailure(
                    downloadId: id,
                    error: error,
                    resumeData: nil,
                )
            }
            return
        }

        Task {
            await DownloadManager.shared.handleFileDownloaded(
                downloadId: id,
                tempURL: persistentURL,
            )
        }
    }

    private static func openForWriting(_ url: URL) throws -> FileHandle {
        let fm = FileManager.default
        if !fm.fileExists(atPath: url.path) {
            guard fm.createFile(atPath: url.path, contents: nil) else {
                throw CocoaError(.fileWriteUnknown)
            }
        }
        return try FileHandle(forWritingTo: url)
    }

    private static func closeHandle(_ transfer: inout PartialTransfer) {
        if let handle = transfer.handle {
            try? handle.close()
        }
        transfer.handle = nil
    }
}
