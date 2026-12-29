package dev.smoores.storyteller.downloads

import dev.smoores.storyteller.model.BookID
import dev.smoores.storyteller.model.DownloadOperation
import dev.smoores.storyteller.model.DownloadUpdate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DownloadSessionTest {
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
    fun recordThatDisappearsAfterImportingCompleted() {
        var session = DownloadSession()
        session = session.apply(listOf(update("Dune", "downloading"), update("Emma", "downloading")))
        session = session.apply(listOf(update("Dune", "importing", 400, 400), update("Emma", "downloading")))
        // Emma vanishes from downloading: cancelled, not finished.
        session = session.apply(emptyList())

        assertEquals(listOf("Dune"), session.completed.map { it.bookTitle })
        assertTrue(session.failed.isEmpty())
    }

    @Test
    fun redownloadingAFinishedBookTakesItOutOfCompleted() {
        var session = DownloadSession()
        session = session.apply(listOf(update("Dune", "importing")))
        session = session.apply(emptyList())
        session = session.apply(listOf(update("Dune", "queued")))

        assertTrue(session.completed.isEmpty())
    }

    @Test
    fun onlyFailuresDuringTheSessionCount() {
        var session = DownloadSession()
        session = session.apply(
            listOf(
                // Already given up on before this session started.
                update("Old", "failed"),
                update("Dune", "downloading"),
            ),
        )
        session = session.apply(listOf(update("Old", "failed"), update("Dune", "failed", willAutoRetry = true)))
        session = session.apply(listOf(update("Old", "failed"), update("Dune", "failed")))

        assertEquals(listOf("Dune"), session.failed.map { it.bookTitle })

        // Retrying it takes it out again.
        session = session.apply(listOf(update("Old", "failed"), update("Dune", "queued")))
        assertTrue(session.failed.isEmpty())
    }
}
