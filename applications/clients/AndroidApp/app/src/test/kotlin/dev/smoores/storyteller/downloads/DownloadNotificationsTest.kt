package dev.smoores.storyteller.downloads

import dev.smoores.storyteller.model.BookID
import dev.smoores.storyteller.model.DownloadOperation
import dev.smoores.storyteller.model.DownloadUpdate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DownloadNotificationsTest {
    private fun update(
        title: String,
        state: String,
        received: Long = 0,
        expected: Long? = null,
        willAutoRetry: Boolean = false,
    ) = DownloadUpdate(
        operation = DownloadOperation(BookID("source", title), "audio"),
        state = state,
        progress = null,
        bookTitle = title,
        receivedBytes = received,
        expectedBytes = expected,
        willAutoRetry = willAutoRetry,
    )

    @Test
    fun singleDownloadNotificationShowsTitleProgressAndCancel() {
        val content = DownloadNotifications.content(
            listOf(update("Dune", "downloading", received = 250_000_000, expected = 1_000_000_000)),
        )
        assertEquals("Dune", content.title)
        assertEquals("25%", content.text)
        assertEquals(25, content.progress)
        assertEquals(DownloadOperation(BookID("source", "Dune"), "audio"), content.cancelTarget)
    }

    @Test
    fun interruptedDownloadSaysItIsWaiting() {
        val content = DownloadNotifications.content(listOf(update("Dune", "paused")))
        assertEquals("Waiting to resume", content.text)
        assertNull(content.progress)
    }

    @Test
    fun severalDownloadsAreSummarised() {
        val content = DownloadNotifications.content(
            listOf(
                update("Dune", "downloading", received = 100, expected = 400),
                update("Emma", "queued", received = 0, expected = 600),
                // Given up on: not part of the ongoing transfer.
                update("Gone", "failed", willAutoRetry = false),
            ),
        )
        assertEquals("Downloading 2 books", content.title)
        assertEquals("10%", content.text)
        assertEquals(10, content.progress)
        assertNull(content.cancelTarget)
    }

    @Test
    fun unknownSizesGiveIndeterminateProgress() {
        val content = DownloadNotifications.content(
            listOf(update("A", "downloading", received = 10), update("B", "queued")),
        )
        assertNull(content.progress)
        assertEquals("", content.text)
    }

    @Test
    fun finishedBooksStayInTheTotals() {
        val content = DownloadNotifications.content(
            updates = listOf(
                update("Emma", "downloading", received = 100, expected = 400),
                update("Gone", "failed"),
            ),
            completed = listOf(update("Dune", "importing", received = 600, expected = 600)),
        )

        assertEquals("Downloading 2 books", content.title)
        assertEquals("1 of 2 done · 70%", content.text)
        assertEquals(70, content.progress)
        assertNull(content.cancelTarget)
        assertEquals(listOf("25% · Emma", "Done · Dune"), content.lines)
    }

    @Test
    fun expandedLinesPutActiveDownloadsFirstAndCapTheList() {
        val content = DownloadNotifications.content(
            listOf(
                update("Queued 1", "queued"),
                update("Retrying", "failed", willAutoRetry = true),
                update("Paused", "paused"),
                update("Queued 2", "queued"),
                update("Active", "downloading", received = 5, expected = 10),
                update("Queued 3", "queued"),
            ),
        )

        assertEquals(
            listOf(
                "50% · Active",
                "Waiting · Queued 1",
                "Waiting · Queued 2",
                "Waiting · Queued 3",
                "+2 more",
            ),
            content.lines,
        )
    }

    @Test
    fun finishedBooksAreListedLastAndFoldIntoMoreFirst() {
        val content = DownloadNotifications.content(
            updates = listOf(
                update("Queued 1", "queued"),
                update("Active", "downloading", received = 5, expected = 10),
                update("Queued 2", "queued"),
            ),
            completed = listOf(update("Dune", "importing"), update("Emma", "importing"), update("Hobbit", "importing")),
        )

        assertEquals(
            listOf(
                "50% · Active",
                "Waiting · Queued 1",
                "Waiting · Queued 2",
                "Done · Dune",
                "+2 more",
            ),
            content.lines,
        )
    }

    @Test
    fun singleDownloadHasNoExpandedLines() {
        val content = DownloadNotifications.content(listOf(update("Dune", "downloading")))
        assertTrue(content.lines.isEmpty())
    }

    @Test
    fun finishedSummaries() {
        val dune = update("Dune", "importing")
        val emma = update("Emma", "importing")

        assertNull(DownloadNotifications.finished(emptyList(), emptyList()))
        assertEquals(
            DownloadFinishedContent("Dune", "Download complete", opens = DownloadsDestination.Downloaded),
            DownloadNotifications.finished(listOf(dune), emptyList()),
        )
        assertEquals(
            DownloadFinishedContent("Downloaded 2 books", "Dune, Emma", opens = DownloadsDestination.Downloaded),
            DownloadNotifications.finished(listOf(dune, emma), emptyList()),
        )
        assertEquals(
            DownloadFinishedContent(
                "Couldn't download Emma",
                "1 downloaded · Tap to retry",
                opens = DownloadsDestination.Downloading,
            ),
            DownloadNotifications.finished(listOf(dune), listOf(update("Emma", "failed"))),
        )
        assertEquals(
            DownloadFinishedContent("2 downloads failed", "Tap to retry", opens = DownloadsDestination.Downloading),
            DownloadNotifications.finished(
                emptyList(),
                listOf(update("Dune", "failed"), update("Emma", "failed")),
            ),
        )
    }
}
