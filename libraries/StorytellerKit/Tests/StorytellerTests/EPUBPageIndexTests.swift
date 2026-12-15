import Foundation
import Testing
import ZIPFoundation

@testable import StorytellerKit

struct EPUBPageIndexTests {
    @StorytellerUIActor
    @Test func pageLabelsFollowTheStartOfTheVisibleRange() async throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        let root = dir.appendingPathComponent("book")
        defer { try? FileManager.default.removeItem(at: dir) }
        func write(_ path: String, _ content: String) throws {
            let file = root.appendingPathComponent(path)
            try FileManager.default.createDirectory(
                at: file.deletingLastPathComponent(),
                withIntermediateDirectories: true,
            )
            try Data(content.utf8).write(to: file)
        }
        try write(
            "META-INF/container.xml",
            """
            <container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>
            """,
        )
        try write(
            "OPS/book.opf",
            """
            <package><manifest>
              <item id="nav" href="toc/nav.xhtml" properties="nav" \
            media-type="application/xhtml+xml"/>
              <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
            </manifest><spine/></package>
            """,
        )
        try write(
            "OPS/toc/nav.xhtml",
            """
            <html xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="page-list"><ol>
              <li><a href="../a%20b.xhtml#one">1</a></li>
              <li><a href="../a%20b.xhtml#two">2</a></li>
            </ol></nav></body></html>
            """,
        )
        try write(
            "OPS/a b.xhtml",
            """
            <html><head></head><body><p id="one">First</p><p>More<span \
            id="two"></span>Second</p></body></html>
            """,
        )
        try write(
            "OPS/toc.ncx",
            """
            <ncx><pageList><pageTarget><navLabel><text>xii</text></navLabel>
              <content src="a%20b.xhtml#one"/></pageTarget></pageList></ncx>
            """,
        )
        try write(
            "OPS/other.xhtml",
            """
            <html><head></head><body><span role="doc-pagebreak" \
            aria-label="iv"></span><p>Text</p></body></html>
            """,
        )
        func index(_ name: String) throws -> EPUBPageIndex {
            let url = dir.appendingPathComponent(name)
            try FileManager.default.zipItem(at: root, to: url, shouldKeepParent: false)
            return EPUBPageIndex(url: url)
        }

        let book = try index("nav.epub")
        let chapter = await book.chapter(href: "OPS/a%20b.xhtml")
        #expect(chapter.text(at: "epubcfi(/6/2!/4,/2[one]/1:0,/4/3:2)") == "Page 1 of 2")
        #expect(chapter.text(at: "epubcfi(/6/2!/4/4/1:2)") == "Page 1 of 2")
        #expect(chapter.text(at: "epubcfi(/6/2!/4/4/3:0)") == "Page 2 of 2")
        let other = await book.chapter(href: "OPS/other.xhtml")
        #expect(other.text(at: "epubcfi(/6/4!/4/4/1:0)") == "Page iv")
        #expect(other.text(at: nil) == "No pages available")

        let h = try await ProtocolTestSession.make()
        h.session.printPageIndex = book
        h.view.location.href = chapter.href
        h.view.location.cfi = "epubcfi(/6/2!/4/4/3:0)"
        h.session.navigation.snapshot = h.view.snapshot()
        #expect(h.session.scrollingPageText == nil)
        #expect(h.session.printChapterTask == nil)
        h.view.location.flow = "scrolled"
        h.session.navigation.snapshot = h.view.snapshot()
        _ = h.session.scrollingPageText
        await h.session.printChapterTask?.value
        #expect(h.session.scrollingPageText == "Page 2 of 2")
        #expect(h.session.readerLocation == h.view.location)
        await h.close()

        try write("OPS/toc/nav.xhtml", "<html><body></body></html>")
        let ncx = try index("ncx.epub")
        let front = await ncx.chapter(href: "OPS/a b.xhtml")
        #expect(front.text(at: "epubcfi(/6/2!/4/2/1:0)") == "Page xii")
    }
}
