// Stand-in for ReadiumAdapterGCDWebServer.
import Foundation
import ReadiumShared

public final class GCDHTTPServer {
    public init(assetRetriever: HTTPServerAssetRetriever) {
        self.assetRetriever = assetRetriever
    }

    public let assetRetriever: HTTPServerAssetRetriever
}
