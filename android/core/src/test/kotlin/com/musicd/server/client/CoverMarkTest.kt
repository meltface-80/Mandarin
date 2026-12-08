package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The service's mark on a cover (item 565): its proportions, who wears one, Now playing's service, the share card's mark and score. */
class CoverMarkTest {
    private val near = 0.01f

    @Test fun `a tile's mark is a 22 chip 6 in, a 13 glyph, 6 round, on a 120 cover, and in proportion on any other`() {
        val t = CoverMark.sizes(120f, page = false)
        assertEquals(22f, t.chip, near); assertEquals(6f, t.inset, near); assertEquals(13f, t.glyph, near); assertEquals(6f, t.round, near)
        assertEquals("its left edge, from the cover's right", 120f - 6f - 22f, t.left(0f, 120f), near)
        // The mini player's 64 cover: the same proportion.
        val mini = CoverMark.sizes(64f, page = false)
        assertEquals(64f * 22 / 120, mini.chip, near)
        assertEquals(mini.chip / mini.glyph, t.chip / t.glyph, near)
    }

    @Test fun `a page's mark is a 28 chip 8 in, a 16 glyph, 8 round, on a 275 sleeve`() {
        val p = CoverMark.sizes(275f, page = true)
        assertEquals(28f, p.chip, near); assertEquals(8f, p.inset, near); assertEquals(16f, p.glyph, near); assertEquals(8f, p.round, near)
        assertTrue("smaller than a tile's in proportion", p.chip / 275 < CoverMark.CHIP)
    }

    @Test fun `only a Qobuz, Tidal or Spotify album wears one`() {
        assertEquals("qobuz", CoverMark.of("qobuz"))
        assertEquals("tidal", CoverMark.of("tidal"))
        assertEquals("spotify", CoverMark.of("spotify"))   // back with item 586
        assertNull(CoverMark.of(null)); assertNull(CoverMark.of("")); assertNull(CoverMark.of("local")); assertNull(CoverMark.of("apple"))
    }

    @Test fun `Now playing says the service a track streams from, and none for a file of the library`() {
        fun view(np: String) = NowPlayingView.of(ZoneState.parse(JSONObject(
            """{"revision": 1, "zone": {"zone_id": "Z", "display_name": "Kitchen", "state": "playing", "outputs": [], "now_playing": $np}}""")), 0L)!!
        assertEquals("qobuz", view("""{"line1": "Q Song 1", "line2": "Q Artist", "line3": "Q Album", "image_key": "k", "source": "qobuz"}""").source)
        assertEquals("tidal", view("""{"line1": "T", "line2": "", "line3": "", "image_key": null, "source": "tidal"}""").source)
        assertNull(view("""{"line1": "Song 1", "line2": "Artist A", "line3": "Album One", "image_key": "k"}""").source)
        assertNull(view("""{"line1": "Song 1", "line2": "", "line3": "", "image_key": "k", "source": null}""").source)
    }

    @Test fun `the share card's mark is the album page's on its 464 cover, and the score moves to the cover's top left`() {
        val m = CardLayout.MARK
        assertEquals(47.24f, m.chip, near); assertEquals(13.5f, m.inset, near); assertEquals(27f, m.glyph, near); assertEquals(13.5f, m.round, near)
        val left = m.left(CardLayout.ART_X.toFloat(), CardLayout.ART.toFloat())
        assertEquals(CardLayout.ART_X + CardLayout.ART - 13.5f - 47.24f, left, near)
        assertEquals("the score from the cover's left edge", CardLayout.ART_X + CardLayout.SCORE_PAD, CardLayout.SCORE_X)
        assertTrue("the score's left edge well clear of the mark", CardLayout.SCORE_X + 200 < left)
    }
}
