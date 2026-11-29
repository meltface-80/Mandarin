package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDateTime
import java.time.ZoneId

/** Listening History natively (item 552): an entry read as the server answers, said as the page's listen-history.js says it, played again as it asks. */
class ListenHistoryTest {
    private val album = JSONObject("""{"ids":[4,5,6],"kind":"album","at":1700000000000,"from":1699999000000,"tracks":3,"title":"Album One","artist":"Artist A",
        "album":"Album One","offset":3,"image_key":"k1","zone":"Kitchen"}""")
    private val track = JSONObject("""{"ids":[7],"kind":"track","at":1700000000000,"from":1700000000000,"tracks":1,"title":"Song","artist":"Artist B",
        "album":"Hi Res","offset":5,"track_index":2,"image_key":null,"zone":"Kitchen"}""")

    @Test fun `an entry as the server answers it`() {
        val a = HistoryEntry.parse(album)
        assertEquals(listOf(4L, 5L, 6L), a.ids)
        assertTrue(a.isAlbum)
        assertEquals(3L, a.offset)
        assertNull(a.trackIndex)
        assertEquals("k1", a.imageKey)
        val t = HistoryEntry.parse(track)
        assertEquals(2, t.trackIndex)
        assertNull("no cover", t.imageKey)
        val page = HistoryPage.parse(JSONObject().put("entries", org.json.JSONArray().put(album).put(track)).put("share", 75))
        assertEquals(listOf("Album One", "Song"), page.entries.map { it.title })
        assertEquals(75, page.share)
        assertEquals("unset, 90%", 90, HistoryPage.parse(JSONObject("""{"entries":[]}""")).share)
    }

    @Test fun `the second line, an album's artist and tracks, a track's artist and album`() {
        assertEquals("Artist A · 3 tracks", HistoryEntry.parse(album).sub)
        assertEquals("Artist B · Hi Res", HistoryEntry.parse(track).sub)
        assertEquals("3 tracks", HistoryEntry.parse(JSONObject(album.toString()).put("artist", "")).sub)
        assertEquals("Hi Res", HistoryEntry.parse(JSONObject(track.toString()).put("artist", JSONObject.NULL)).sub)
    }

    @Test fun `when it was heard, the time today, Yesterday, else the day`() {
        val zone = ZoneId.of("Europe/London")
        fun at(y: Int, mo: Int, d: Int, h: Int, mi: Int) = LocalDateTime.of(y, mo, d, h, mi).atZone(zone).toInstant().toEpochMilli()
        val now = at(2026, 11, 29, 10, 0)
        assertEquals("08:05", ListenHistory.whenText(at(2026, 11, 29, 8, 5), now, zone))
        assertEquals("00:00", ListenHistory.whenText(at(2026, 11, 29, 0, 0), now, zone))
        assertEquals("Yesterday 21:04", ListenHistory.whenText(at(2026, 11, 28, 21, 4), now, zone))
        assertEquals("Yesterday 00:00", ListenHistory.whenText(at(2026, 11, 28, 0, 0), now, zone))
        assertEquals("27 Nov 23:59", ListenHistory.whenText(at(2026, 11, 27, 23, 59), now, zone))
        assertEquals("3 Dec 2025 09:30", ListenHistory.whenText(at(2025, 12, 3, 9, 30), now, zone))
    }

    @Test fun `played again, the album from its start, the track alone, nothing for what's gone`() {
        val (path, body) = HistoryEntry.parse(album).replay("z1")!!
        assertEquals("/api/play", path)
        assertEquals(listOf("kind", "offset", "title", "zone_or_output_id"), body.keySet().sorted())
        assertEquals(3L, body.getLong("offset")); assertEquals("Album One", body.getString("title")); assertEquals("z1", body.getString("zone_or_output_id")); assertEquals("play_now", body.getString("kind"))
        val (tPath, tBody) = HistoryEntry.parse(track).replay("z1")!!
        assertEquals("/api/play-track", tPath)
        assertEquals(listOf("kind", "offset", "only", "title", "track", "zone_or_output_id"), tBody.keySet().sorted())
        assertEquals(5L, tBody.getLong("offset")); assertEquals(2, tBody.getInt("track")); assertEquals("Song", tBody.getString("title"))
        assertEquals("z1", tBody.getString("zone_or_output_id")); assertEquals("play_now", tBody.getString("kind")); assertTrue(tBody.getBoolean("only"))
        val gone = HistoryEntry.parse(JSONObject(album.toString()).put("offset", JSONObject.NULL))
        assertFalse(gone.playable); assertNull(gone.replay("z1"))
        val moved = HistoryEntry.parse(JSONObject(track.toString()).also { it.remove("track_index") })
        assertFalse("a track whose place is gone", moved.playable); assertNull(moved.replay("z1"))
        assertTrue(HistoryEntry.parse(track).playable)
    }

    @Test fun `the screen's words, its choices and its paths`() {
        assertEquals("Nothing heard matches that.", ListenHistory.empty("x", 90))
        assertEquals("Nothing yet. A track is in your history once you’ve heard 80% of it; an album heard through is one entry.", ListenHistory.empty("", 80))
        assertEquals("A track counts once 75% of it has played", ListenHistory.shareSaid(75))
        assertEquals("Couldn’t load: HTTP 500", ListenHistory.failed("HTTP 500"))
        assertEquals(listOf("newest", "oldest", "artist", "title"), ListenHistory.SORTS.map { it.value })
        assertEquals(listOf("Newest first", "Oldest first", "Artist", "Title"), ListenHistory.SORTS.map { it.words })
        assertEquals(listOf("50", "60", "70", "75", "80", "85", "90", "95", "100"), ListenHistory.SHARES.map { it.value })
        assertEquals("90%", Choice.words(ListenHistory.SHARES, "90"))
        val asked = ArrayList<String>()
        LibraryClient { asked += it; JSONObject("""{"entries":[],"share":90}""") }.listenHistory("rock & roll", "artist")
        assertEquals(listOf("/api/history?q=rock%20%26%20roll&sort=artist"), asked)
        assertEquals("history?zone=z%201", ShellRoute.history("z 1"))
        assertTrue(ShellRoute.HISTORY.startsWith("history?"))
    }
}
