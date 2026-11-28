package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Smart Picks' Why these picks and Tune as the app reads them (item 550, PicksTune.kt): the server's answers as
 * recorded by AndroidApiTests (test/golden/android-api.json), and the words the app's sheets say of them, the same as
 * the page's (test/smart-picks-sheets.test.js holds the page to these sentences).
 */
class PicksTuneTest {
    private val golden: JSONObject by lazy {
        val f = listOf("../../test/golden/android-api.json", "../test/golden/android-api.json", "test/golden/android-api.json")
            .map { File(it) }.first { it.exists() }
        JSONObject(f.readText())
    }
    private fun answer(name: String) = golden.getJSONObject(name).getJSONObject("answer")

    @Test fun `Why these picks says each seed, by genre, with what it scored on`() {
        val w = PicksWhy.parse(answer("smart_picks_why"))!!
        assertEquals(listOf("Rock", "Not enough listening yet"), w.groups.map { it.first })
        assertEquals("Rock · 1 seed", w.groupHead("Rock", 1))
        val (a, b) = w.seeds
        assertEquals("Artist A · 1960s · score 1.2", a.head)
        assertEquals("2 whole-album plays (1 in the last 90 days); 3 days of its tracks played on their own; reduced: widely played", a.parts)
        assertEquals(listOf("Album One"), a.albums)
        assertEquals("Artist B", b.head)   // owned: no score said
        assertEquals("among the artists you own most of (not enough listening yet); not found on MusicBrainz, so not used", b.parts)
        assertEquals("Tuned: Adventure: Near.", w.tunedWords)
        assertEquals("Next in line, not chosen today: Various (0.1)", w.leftWords)
        assertTrue(w.numbers.startsWith("A whole album played counts 0.5, and up to 1 when recent (half-life 90 days); "))
        assertTrue(w.numbers.endsWith("A widely played artist counts 25% of its score. A genre with 5% of your listening has a seed at least."))
        assertEquals(listOf("Artist A"), w.seedsOf("labradford "))
        assertEquals(emptyList<String>(), w.seedsOf("Nobody"))
        assertNull(PicksWhy.parse(JSONObject().put("why", JSONObject.NULL)))
    }

    @Test fun `Tune as kept, its stops, and a Tune drafted and sent`() {
        val v = TuneView.parse(answer("smart_picks_tune"))
        assertEquals(TuneDraft.DEFAULT, v.tune)
        assertEquals(listOf("Recent", "6 weeks", "3 months", "A year", "All time"), v.windows)
        assertEquals("Far", v.adventures[4])
        val d = v.tune.level("genres", "Rock", "more").level("decades", "1960s", "never").copy(window = 4, more = listOf("Artist A"))
        assertEquals("more", d.levelOf("genres", "Rock"))
        assertEquals("as", d.levelOf("genres", "Jazz"))
        assertEquals("a genre set, though not of the listening, is still listed", listOf("Rock" to 0.0), v.items("genres", d))
        assertEquals("as", d.level("genres", "Rock", "as").levelOf("genres", "Rock"))
        val j = d.json()
        assertEquals(4, j.getInt("window"))
        assertEquals("more", j.getJSONObject("genres").getString("Rock"))
        assertEquals("Artist A", j.getJSONArray("more").getString(0))
        assertEquals(d, TuneDraft.parse(j))
        assertEquals("Rock 42%", TuneView.itemWords("Rock", 0.42))
        assertEquals("Labradford was suggested because you play Artist A and Artist B. Each change rebuilds today's picks.",
            TuneView.pickIntro("Labradford", listOf("Artist A", "Artist B")))
    }
}
