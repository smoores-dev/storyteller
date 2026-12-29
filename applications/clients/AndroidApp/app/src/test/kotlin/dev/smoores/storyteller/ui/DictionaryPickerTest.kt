package dev.smoores.storyteller.ui

import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(manifest = Config.NONE, sdk = [28])
class DictionaryPickerTest {
    @Test
    fun appendsEncodedSelectionToPathOrQuery() {
        for (prefix in listOf("https://example.org/wiki/", "https://example.org/search?q=")) {
            assertEquals(prefix + "caf%C3%A9%20%2F%20tea%3F%23%26", dictionaryUrl(prefix, " café / tea?#& "))
        }
    }

    @Test
    fun bareDomainKeepsWordOutOfHostname() {
        assertEquals("https://example.org/foo", dictionaryUrl(" https://example.org ", "foo"))
    }

    @Test
    fun invalidPrefixesAreRejected() {
        for (prefix in listOf(null, "", "example.org/", "https://", "file:///tmp/", "javascript:alert(1)", "https://a@b/")) {
            assertNull(dictionaryUrl(prefix, "word"))
        }
    }

    @Test
    fun preAndroidTenUsesReadOnlyProcessText() {
        val intent = dictionaryIntents("word", "example.dictionary").single()
        assertEquals("example.dictionary", intent.`package`)
        assertEquals(Intent.ACTION_PROCESS_TEXT, intent.action)
        assertEquals("text/plain", intent.type)
        assertEquals("word", intent.getStringExtra(Intent.EXTRA_PROCESS_TEXT))
        assertTrue(intent.getBooleanExtra(Intent.EXTRA_PROCESS_TEXT_READONLY, false))
    }

    @Test
    fun onlyExportedActivitiesWithGrantedPermissionsCanStart() {
        val app = RuntimeEnvironment.getApplication()
        shadowOf(app).grantPermissions("example.GRANTED")
        fun activity(exported: Boolean, permission: String?) = ActivityInfo().also {
            it.exported = exported
            it.permission = permission
        }
        assertTrue(canStart(app, activity(exported = true, permission = null)))
        assertTrue(canStart(app, activity(exported = true, permission = "example.GRANTED")))
        assertFalse(canStart(app, activity(exported = true, permission = "example.DENIED")))
        assertFalse(canStart(app, activity(exported = false, permission = null)))
    }

    @Test
    fun automaticAndWiktionaryOpenTheSamePage() {
        val app = RuntimeEnvironment.getApplication()
        val prefs = app.getSharedPreferences("readerControls", Context.MODE_PRIVATE)
        for (choice in listOf(null, WIKTIONARY_PREFIX)) {
            prefs.edit().putString(DICTIONARY_KEY, choice).commit()
            val lookup = dictionaryLookup(app, " Suddenly, ")
            assertTrue(lookup.appIntents.isEmpty())
            assertEquals("https://en.wiktionary.org/w/index.php?go=Go&search=Suddenly%2C", lookup.webUrl)
        }
    }
}
