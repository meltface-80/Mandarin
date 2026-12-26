package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDateTime
import java.time.ZoneId
import java.util.Locale

/** The stats page (item 681): the numbers read as the server answers them, and said as the screen says them. */
class ListenStatsTest {
    private val zone = ZoneId.of("Europe/London")
    private val jan1 = LocalDateTime.of(2026, 1, 1, 0, 0).atZone(zone).toInstant().toEpochMilli()
    private val year = JSONObject("""{"period":"year","year":2026,"since":$jan1,"minutes":12480,"albums":214,"albums_through":57,"genres":11,
        "top_albums":[{"offset":3,"title":"OK Computer","artist":"Radiohead","image_key":"k3","plays":12,"minutes":200,"sittings":14},
                      {"offset":null,"title":"Kind of Blue","artist":"Miles Davis","image_key":null,"minutes":45,"sittings":1}],
        "genre_shares":[{"key":"rock","title":"Rock","minutes":6000,"percent":48},{"key":"other","title":"Other","minutes":200,"percent":2}]}""")

    @Test fun `the numbers as the server answers them`() {
        val s = Stats.parse(year)
        assertEquals("year", s.period)
        assertEquals(12480L, s.minutes)
        assertEquals(214, s.albums)
        assertEquals(57, s.albumsThrough)
        assertEquals(11, s.genres)
        assertFalse(s.empty)
        assertEquals(listOf("OK Computer", "Kind of Blue"), s.topAlbums.map { it.title })
        assertEquals(3L, s.topAlbums[0].offset)
        assertNull(s.topAlbums[1].offset)
        assertNull(s.topAlbums[1].imageKey)
        assertEquals(listOf(12, 1), s.topAlbums.map { it.plays })   // its plays (item 682), else an older server's sittings
        assertEquals(listOf(48, 2), s.genreShares.map { it.percent })
        assertEquals("other", s.genreShares[1].key)
    }

    @Test fun `nothing heard`() {
        val s = Stats.parse(JSONObject("""{"period":"all","year":2026,"since":null,"minutes":0,"albums":0,"albums_through":0,"genres":0,"top_albums":[],"genre_shares":[]}"""))
        assertTrue(s.empty)
        assertEquals("Nothing heard yet", ListenStats.since(s, zone, Locale.UK))
        assertEquals("Nothing heard yet this year", ListenStats.since(s.copy(period = "year"), zone, Locale.UK))
    }

    @Test fun `said as the screen says it`() {
        val s = Stats.parse(year)
        assertEquals("Since 1 January 2026", ListenStats.since(s, zone, Locale.UK))
        assertEquals("Radiohead · 3 h 20 min · 12 plays", s.topAlbums[0].sub)
        assertEquals("Miles Davis · 45 min · 1 play", s.topAlbums[1].sub)
        assertEquals("2 h", ListenStats.duration(120))
        assertEquals("12,480", ListenStats.figure(12480, Locale.UK))
        assertEquals("/api/stats?period=year", ListenStats.path("year"))
        assertEquals("/api/stats?period=all", ListenStats.path("all"))
        assertEquals("/api/stats?period=year", ListenStats.path("anything"))
    }
}
