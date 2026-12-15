package dev.smoores.storyteller.model

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CoverPlaybackTest {
    private val defaults = AppSettings(30.0, 300.0, false, false)
    private val enabled = defaults.copy(tapToPlayPreferredPlayer = true)
    private val preferAudio = enabled.copy(preferAudioOverEbook = true)
    private val ebook = BookMedia("ebook", null, null, "", "", null, true, true, null, null)
    private val audio = ebook.copy(category = "audio")
    private val synced = ebook.copy(category = "synced")

    @Test
    fun showDetailsByDefaultOrWithoutDownloads() {
        assertNull(defaults.coverPlaybackMode(listOf(synced)))
        assertNull(enabled.coverPlaybackMode(emptyList()))
        assertNull(enabled.coverPlaybackMode(listOf(ebook.copy(downloaded = false))))
    }

    @Test
    fun downloadedReadaloudWinsRegardlessOfPreference() {
        val all = listOf(ebook, audio, synced)
        assertEquals("synced", enabled.coverPlaybackMode(all))
        assertEquals("synced", preferAudio.coverPlaybackMode(all))
    }

    @Test
    fun preferenceBreaksTiesOnlyBetweenDownloadedFormats() {
        val both = listOf(audio, ebook, synced.copy(downloaded = false))
        assertEquals("ebook", enabled.coverPlaybackMode(both))
        assertEquals("audio", preferAudio.coverPlaybackMode(both))
        assertEquals("ebook", preferAudio.coverPlaybackMode(listOf(ebook)))
        assertEquals("audio", enabled.coverPlaybackMode(listOf(audio)))
    }
}
