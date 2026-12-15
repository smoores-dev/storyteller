import Foundation
import SwiftSoup
import ZIPFoundation

actor EPUBPageIndex {
    struct Chapter: Sendable {
        let href: String
        var markers: [(path: [Int], label: String)] = []
        var total: Int?

        func text(at cfi: String?) -> String {
            guard !markers.isEmpty, let cfi, let start = Self.startPath(cfi),
                let marker = markers.last(where: { !start.lexicographicallyPrecedes($0.path) })
            else { return "No pages available" }
            if let total { return "Page \(marker.label) of \(total)" }
            return "Page \(marker.label)"
        }

        // A range CFI shares its first steps between the start and end paths.
        private static func startPath(_ cfi: String) -> [Int]? {
            let stripped = cfi.replacingOccurrences(
                of: #"\[(?:\^.|[^\]^])*\]"#,
                with: "",
                options: .regularExpression,
            )
            guard let separator = stripped.lastIndex(of: "!") else { return nil }
            let local = stripped[stripped.index(after: separator)...]
            let path = local.split(separator: ",", omittingEmptySubsequences: false).prefix(2)
                .joined()
            let steps = path.split(separator: "/").compactMap { Int($0.prefix(while: \.isNumber)) }
            return steps.isEmpty ? nil : steps
        }
    }

    private let url: URL
    private var labels: [String: [String: String]] = [:]
    private var total: Int?
    private var loaded = false

    init(url: URL) { self.url = url }

    func chapter(href: String) -> Chapter {
        var chapter = Chapter(href: href)
        guard !Task.isCancelled else { return chapter }
        if !loaded {
            loaded = true
            try? loadPageList()
        }
        let path = href.removingPercentEncoding ?? href
        let targets = labels[path] ?? [:]
        if let label = targets[""] { chapter.markers.append(([], label)) }
        guard let html = try? EPUBContentLoader.loadSection(from: url, href: path),
            !targets.isEmpty || html.contains("pagebreak"),
            let doc = try? SwiftSoup.parse(html),
            let elements = try? doc.getAllElements()
        else { return chapter }

        chapter.total = total
        for element in elements.array() {
            if Task.isCancelled { break }
            let id = element.id()
            let listed = id.isEmpty ? nil : targets[id]
            guard let label = listed ?? BookImageIndexer.pageBreakLabel(for: element),
                !label.isEmpty
            else { continue }
            if listed == nil { chapter.total = nil }
            // CFI element steps are even and one-based. Text occupies the odd steps.
            var steps: [Int] = []
            var node = element
            while let parent = node.parent(), !(parent is Document) {
                guard let index = try? node.elementSiblingIndex() else { break }
                steps.append(2 * (index + 1))
                node = parent
            }
            chapter.markers.append((steps.reversed(), label))
        }
        return chapter
    }

    private func loadPageList() throws {
        let archive = try Archive(url: url, accessMode: .read)
        let opf = try SMILParser.findOPFPath(in: archive)
        let data = try SMILParser.extractFile(from: archive, path: opf)
        let manifest = try SMILParser.parseOPF(data).manifest.values
        let nav = manifest.first {
            $0.properties?.split(whereSeparator: \.isWhitespace).contains("nav") == true
        }
        let ncx = manifest.first { $0.mediaType == "application/x-dtbncx+xml" }
        for item in [nav, ncx].compactMap({ $0 }) {
            let path = SMILParser.entryPath(
                forHref: item.href,
                relativeTo: (opf as NSString).deletingLastPathComponent,
            )
            guard let bytes = try? SMILParser.extractFile(from: archive, path: path),
                let doc = try? SwiftSoup.parse(
                    String(decoding: bytes, as: UTF8.self),
                    "",
                    Parser.xmlParser(),
                )
            else { continue }
            let dir = (path as NSString).deletingLastPathComponent
            let isNCX = item.id == ncx?.id
            let entries = try doc.select(
                isNCX ? "pageList pageTarget" : "nav[epub:type~=page-list] a"
            )
            var consecutive = true
            for (index, entry) in entries.array().enumerated() {
                let label = try isNCX ? entry.select("navLabel text").text() : entry.text()
                let target = try isNCX ? entry.select("content").attr("src") : entry.attr("href")
                guard !label.isEmpty, !target.isEmpty else {
                    consecutive = false
                    continue
                }
                let parts = target.components(separatedBy: "#")
                let section = SMILParser.normalizePath(
                    SMILParser.entryPath(forHref: parts[0], relativeTo: dir)
                )
                let fragment = parts.count > 1 ? parts[1] : ""
                labels[section, default: [:]][fragment.removingPercentEncoding ?? fragment] = label
                if label != String(index + 1) { consecutive = false }
            }
            if !labels.isEmpty {
                if consecutive { total = entries.size() }
                return
            }
        }
    }
}
