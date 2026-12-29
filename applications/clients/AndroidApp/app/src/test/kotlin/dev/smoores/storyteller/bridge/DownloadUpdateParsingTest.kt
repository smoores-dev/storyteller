package dev.smoores.storyteller.bridge

import dev.smoores.storyteller.model.BookID
import dev.smoores.storyteller.model.DownloadOperation
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(manifest = Config.NONE, sdk = [28])
class DownloadUpdateParsingTest {
    @Test
    fun parsesExtendedDownloadUpdates() {
        val updates = parseDownloadUpdates(
            """
            [{"bookID":"b1","sourceID":"s1","category":"audio","state":"failed",
              "progress":0.25,"bookTitle":"Dune","receivedBytes":250,
              "expectedBytes":1000,"error":"The network connection was lost.",
              "willAutoRetry":true},
             {"bookID":"b2","sourceID":"s1","category":"ebook","state":"queued",
              "bookTitle":"Emma","receivedBytes":0,"willAutoRetry":false}]
            """.trimIndent(),
        )

        assertEquals(2, updates.size)
        val failed = updates[0]
        assertEquals(DownloadOperation(BookID("s1", "b1"), "audio"), failed.operation)
        assertEquals("failed", failed.state)
        assertEquals(0.25, failed.progress!!, 0.0)
        assertEquals("Dune", failed.bookTitle)
        assertEquals(250L, failed.receivedBytes)
        assertEquals(1000L, failed.expectedBytes)
        assertEquals("The network connection was lost.", failed.error)
        assertTrue(failed.willAutoRetry)

        val queued = updates[1]
        assertNull(queued.progress)
        assertNull(queued.expectedBytes)
        assertNull(queued.error)
        assertFalse(queued.willAutoRetry)
    }
}
