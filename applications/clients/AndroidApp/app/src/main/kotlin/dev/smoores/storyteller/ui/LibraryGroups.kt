package dev.smoores.storyteller.ui

import dev.smoores.storyteller.model.Book
import dev.smoores.storyteller.model.BookID
import org.json.JSONObject

internal data class PersonalShelf(
    val sourceID: String,
    val uuid: String,
    val name: String,
    val members: List<String>,
)

internal fun JSONObject.personalShelves(selectedID: String? = null): List<PersonalShelf> {
    val array = getJSONArray("shelves")
    return List(array.length()) { index ->
        val shelf = array.getJSONObject(index)
        val uuid = shelf.getString("uuid")
        val members = shelf.getJSONArray("books")
        val ordered = optJSONArray("bookUUIDs")?.takeIf { uuid == selectedID }
        val ids =
            if (ordered != null) {
                List(ordered.length()) { ordered.getString(it) }
            } else {
                val entries =
                    List(members.length()) { members.getJSONObject(it) }
                        .sortedBy { it.optInt("position", Int.MAX_VALUE) }
                        .map { it.getString("bookUuid") }
                if (
                    shelf.optString("orderBy") == "position" &&
                        shelf.optString("orderDirection") == "desc"
                ) {
                    entries.reversed()
                } else entries
            }
        PersonalShelf(
            getString("sourceID"),
            uuid,
            shelf.getString("name"),
            ids.distinct(),
        )
    }
}

internal data class LibraryGroup(val name: String, val books: List<Book>)

internal fun libraryGroups(
    books: List<Book>,
    shelves: List<PersonalShelf>,
): Map<LibraryCategoryKind, Map<String, LibraryGroup>> {
    val byID = books.associateBy(Book::id)
    val collections = mutableMapOf<String, MutableList<Book>>()
    for (book in books) {
        for (name in book.collections.distinct()) collections
            .getOrPut(name) { mutableListOf() }
            .add(book)
    }
    return mapOf(
        LibraryCategoryKind.Collections to
            collections.keys.sortedWith(String.CASE_INSENSITIVE_ORDER).associateWith { name ->
                LibraryGroup(name, collections.getValue(name).sortedBy { it.sortTitle.lowercase() })
            },
        LibraryCategoryKind.Shelves to
            shelves
                .sortedBy { it.name.lowercase() }
                .associate { shelf ->
                    shelf.uuid to
                        LibraryGroup(
                            shelf.name,
                            shelf.members.mapNotNull { byID[BookID(shelf.sourceID, it)] },
                        )
                },
    )
}
