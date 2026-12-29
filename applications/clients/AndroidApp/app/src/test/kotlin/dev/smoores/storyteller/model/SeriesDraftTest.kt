package dev.smoores.storyteller.model

import org.junit.Assert.assertEquals
import org.junit.Test

class SeriesDraftTest {
    @Test
    fun selectingAnotherSeriesReplacesTheFeaturedRowAndCanBeCleared() {
        val first = SeriesDraft("a", "First", "2.5", true)
        val second = SeriesDraft(null, "Second", "1", false)
        val third = SeriesDraft(null, "Third", "3", false)
        val selected = listOf(first, second, third).withFeaturedSeries(2)
        assertEquals(
            listOf(first.copy(featured = false), second, third.copy(featured = true)),
            selected,
        )
        assertEquals(
            listOf(first.copy(featured = false), second, third),
            selected.withFeaturedSeries(null),
        )
    }
}
