package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A Spotify track's head start away from home (bug list item 708): the server's "made" on a queue item reaches the
 * player, and such a track streamed away waits for six seconds held (ten after a stall); every other track, a file on
 * the phone, and any at home start as they always have.
 */
class HeadStartTest {
    @Test fun a_queue_item_made_as_it_plays_is_read_so_and_any_other_not() {
        val items = Phone.parseItems(JSONArray()
            .put(JSONObject().put("url", "http://box/stream/t1.opus").put("track_id", 1).put("made", true))
            .put(JSONObject().put("url", "http://box/stream/t2.flac").put("track_id", 2)))
        assertTrue(items[0].made)
        assertFalse(items[1].made)
    }

    @Test fun a_spotify_track_away_waits_for_its_head_start_and_nothing_else_does() {
        assertEquals(6_000L, HeadStart.needMs(made = true, streamed = true, away = true, rebuffering = false))
        assertEquals(10_000L, HeadStart.needMs(made = true, streamed = true, away = true, rebuffering = true))
        assertNull(HeadStart.needMs(made = true, streamed = true, away = false, rebuffering = false))
        assertNull(HeadStart.needMs(made = true, streamed = false, away = true, rebuffering = false))
        assertNull(HeadStart.needMs(made = false, streamed = true, away = true, rebuffering = true))
    }
}
