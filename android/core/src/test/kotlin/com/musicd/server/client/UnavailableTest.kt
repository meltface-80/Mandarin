package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A streamed album's tracks its service doesn't stream here (item 669): listed greyed in their places, the page saying why. */
class UnavailableTest {
    private fun track(id: Int, title: String) = """{"track_id":$id,"title":"$title","subtitle":"","length":125}"""
    private fun gone(title: String, no: Int, at: Int) = """{"title":"$title","artist":"Wham!","track_no":$no,"disc_no":1,"duration":262,"at":$at}"""
    private fun page(tracks: List<String>, unavailable: List<String>) = Album.parse(JSONObject(
        """{"album":{"offset":9,"title":"NOW That's What I Call Christmas","subtitle":"Various Artists","source":"qobuz"},"tracks":[${tracks.joinToString(",")}],"unavailable":[${unavailable.joinToString(",")}]}"""))

    @Test fun `each unavailable track goes before the playable one it comes before`() {
        val a = page(listOf(track(1, "One"), track(3, "Three")), listOf(gone("Zero", 1, 0), gone("Two", 3, 1), gone("Four", 5, 2)))
        val rows = Unavailable.rows(a).map { r -> when (r) { is Unavailable.Plays -> a.tracks[r.index].title; is Unavailable.Gone -> "(" + r.track.title + ")" } }
        assertEquals(listOf("(Zero)", "One", "(Two)", "Three", "(Four)"), rows)
        assertEquals("4:22", a.unavailable[0].lengthText)
        assertEquals("Qobuz doesn't stream 3 of this album's tracks here", Unavailable.note(a))
        assertFalse("some play: Play and Queue stay on", Unavailable.none(a))
    }

    @Test fun `none playable, the page says so and Play is off`() {
        val a = page(emptyList(), listOf(gone("Last Christmas", 1, 0), gone("Step Into Christmas", 2, 0)))
        assertTrue(Unavailable.none(a))
        assertEquals("Qobuz doesn't stream this album here", Unavailable.note(a))
        assertEquals(2, Unavailable.rows(a).count { it is Unavailable.Gone })
    }

    @Test fun `an album that plays whole says nothing`() {
        val a = page(listOf(track(1, "One")), emptyList())
        assertNull(Unavailable.note(a))
        assertFalse(Unavailable.none(a))
        assertEquals(listOf<Unavailable.Row>(Unavailable.Plays(0)), Unavailable.rows(a))
    }
}
