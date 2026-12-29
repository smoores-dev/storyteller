package dev.smoores.storyteller.ui

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(manifest = Config.NONE, sdk = [28])
class LibraryGroupsTest {
    private val response =
        JSONObject(
            """{
          "sourceID": "server",
          "bookUUIDs": ["b", "a", "a"],
          "shelves": [
            {"uuid": "one", "name": "Favorites", "books": []},
            {"uuid": "two", "name": "Favorites", "orderBy": "position", "orderDirection": "desc",
             "books": [{"bookUuid": "a", "position": 3}, {"bookUuid": "b", "position": 1}]}
          ]
        }"""
        )

    @Test
    fun preservesEmptyShelvesAndDistinctIDs() {
        val shelves = response.personalShelves()
        assertEquals(listOf("a", "b"), shelves.last().members)
        val groups = libraryGroups(emptyList(), shelves).getValue(LibraryCategoryKind.Shelves)
        assertEquals(setOf("one", "two"), groups.keys)
    }

    @Test
    fun usesServerOrderOnlyForOpenedShelfAndDeduplicatesBooks() {
        val shelves = response.personalShelves("two")
        assertEquals(emptyList<String>(), shelves.first().members)
        assertEquals(listOf("b", "a"), shelves.last().members)
    }
}
