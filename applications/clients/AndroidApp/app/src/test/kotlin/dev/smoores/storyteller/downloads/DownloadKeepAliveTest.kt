package dev.smoores.storyteller.downloads

import dev.smoores.storyteller.model.BookID
import dev.smoores.storyteller.model.DownloadOperation
import dev.smoores.storyteller.model.DownloadUpdate
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DownloadKeepAliveTest {
    private fun update(state: String, willAutoRetry: Boolean = false) = DownloadUpdate(
        operation = DownloadOperation(BookID("source", "Book"), "audio"),
        state = state,
        progress = null,
        bookTitle = "Book",
        receivedBytes = 0,
        expectedBytes = null,
        willAutoRetry = willAutoRetry,
    )

    @Test
    fun activeAndInterruptedDownloadsNeedKeepAlive() {
        listOf("queued", "downloading", "importing", "paused").forEach { state ->
            assertTrue(state, DownloadKeepAlive.needsKeepAlive(listOf(update(state))))
        }
    }

    @Test
    fun failedDownloadsNeedKeepAliveOnlyWhileRetrying() {
        assertTrue(DownloadKeepAlive.needsKeepAlive(listOf(update("failed", willAutoRetry = true))))
        assertFalse(DownloadKeepAlive.needsKeepAlive(listOf(update("failed", willAutoRetry = false))))
    }

    @Test
    fun nothingToDoNeedsNoKeepAlive() {
        assertFalse(DownloadKeepAlive.needsKeepAlive(emptyList()))
        assertFalse(DownloadKeepAlive.needsKeepAlive(listOf(update("completed"))))
    }
}
