package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The album's genres on the share card (item 566, as Mallard's items 199 and 212), as the page's sharecard-genres.js lays
 * them out (test/sharecard-genres.test.js holds the page's script to the same table); widths from a stand-in font, half a
 * size a letter.
 */
class ShareCardGenresTest {
    private val font = { s: String, _: Int, size: Int -> s.length * size * 0.5f }

    @Test fun `the chips under the artist, from the words' edge, two rows at most, never into the duck's column`() {
        val duck = CardLayout.INSET + CardLayout.PANE_W - CardLayout.LOGO_PAD - CardLayout.LOGO_D
        assertEquals("the duck's column at 1072, the words' edge at 564: 484 for the chips", listOf(1072, 564), listOf(duck, CardLayout.TEXT_X))
        val g = CardGenres.measure(font, listOf("Alternative & Indie", "Shoegaze", "Dream Pop", "Noise Pop", "Rock"), CardLayout.TEXT_X, duck)
        // 19 letters at 15 a letter, 18 to each end: 321; then 156 and 171 on the next row, Noise Pop past 484 and no third row.
        assertEquals(listOf(CardGenres.Chip("Alternative & Indie", 564, 0, 321), CardGenres.Chip("Shoegaze", 564, 64, 156), CardGenres.Chip("Dream Pop", 734, 64, 171)), g.chips)
        assertEquals("24 under the artist, two rows of 50, 14 apart", 24 + 64 + 50, g.h)
        assertTrue("clear of the duck's column", g.chips.all { it.x + it.w <= duck - 24 })
        assertEquals("each once, trimmed, four at most", listOf("Rock", "Pop", "Jazz", "Soul"),
            CardGenres.measure(font, listOf(" Rock ", "Rock", "Pop", "Jazz", "Soul", "Funk"), 0, 10000).chips.map { it.text })
        val one = CardGenres.measure(font, listOf("x".repeat(100), "Rock"), CardLayout.TEXT_X, duck)
        assertEquals("a main genre too wide alone is cut with …, the next under it",
            listOf(CardGenres.Chip("x".repeat(28) + "…", 564, 0, one.chips[0].w), CardGenres.Chip("Rock", 564, 64, 96)), one.chips)
        assertTrue(one.chips[0].w <= 484)
        assertEquals("none: nothing under the artist", CardGenres.NONE, CardGenres.measure(font, listOf(" ", ""), CardLayout.TEXT_X, duck))
    }

    @Test fun `the card grows its words' block by the chips, and none without them`() {
        val without = CardLayout.measure(font, "Loveless", "My Bloody Valentine", "1991", "", "")
        assertNull(without.genreY)
        val with = CardLayout.measure(font, "Loveless", "My Bloody Valentine", "1991", "", "", listOf("Rock"))
        assertEquals("one row: 24 and a chip's 50 more", without.headerTextH + 24 + 50, with.headerTextH)
        assertEquals("the chips' top 24 under the artist", with.textY + without.headerTextH + 24, with.genreY)
        assertEquals(listOf(CardGenres.Chip("Rock", 564, 0, 96)), with.genres.chips)
        assertEquals("still the 600 card", 600, with.cardH)
    }

    @Test fun `the card carries the genres only while UI Settings' switch is on, four at most`() {
        val j = JSONObject("""{"year":1991,"genres":["Alternative & Indie","Shoegaze","Dream Pop","Noise Pop","Rock"]}""")
        assertEquals("no switch said: off", emptyList<String>(), CardFields.parse(j).genres)
        assertEquals(emptyList<String>(), CardFields.parse(JSONObject(j.toString()).put("card", JSONObject().put("genres", false))).genres)
        val on = CardFields.parse(JSONObject(j.toString()).put("card", JSONObject().put("genres", true)))
        assertEquals(listOf("Alternative & Indie", "Shoegaze", "Dream Pop", "Noise Pop"), on.genres)
        assertEquals("drawn again when the genres come", "1991||||false|Alternative & Indie/Shoegaze/Dream Pop/Noise Pop", on.signature)
        assertEquals("1991||||false", CardFields.parse(j).signature)
        assertEquals(emptyList<String>(), CardFields.NONE.genres)
        assertEquals("the switch's words, as the page's", listOf("The share card carries the genres", "The share card leaves the genres out"),
            listOf(SetupSettings.shareGenresSaid(true), SetupSettings.shareGenresSaid(false)))
    }

    @Test fun `a streamed album the server doesn't know carries the album page's genres, while the switch is on (item 678)`() {
        val known = JSONObject("""{"year":2014,"genres":[]}""")
        val on = CardFields.parse(JSONObject(known.toString()).put("card", JSONObject().put("genres", true)))
        assertEquals(listOf("Rock", "Psychedelic Rock"), on.orGenres(listOf("Rock", "", "Psychedelic Rock")).genres)
        assertEquals("four at most", 4, on.orGenres(listOf("A", "B", "C", "D", "E")).genres.size)
        val off = CardFields.parse(JSONObject(known.toString()).put("card", JSONObject().put("genres", false)))
        assertEquals("the switch off: none", emptyList<String>(), off.orGenres(listOf("Rock")).genres)
        assertEquals("no switch said: none", emptyList<String>(), CardFields.parse(known).orGenres(listOf("Rock")).genres)
        assertEquals("nothing from the server: none", emptyList<String>(), CardFields.NONE.orGenres(listOf("Rock")).genres)
        val named = CardFields.parse(JSONObject("""{"genres":["Jazz"],"card":{"genres":true}}"""))
        assertEquals("the server's own kept", listOf("Jazz"), named.orGenres(listOf("Rock")).genres)
    }
}
