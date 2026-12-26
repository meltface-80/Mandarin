package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** A Spotify album's page opened (item 713): the server told its offset, for a Spotify album alone, without waiting. */
class SpotifyReadyTest {
    private fun album(source: String?) = AlbumSummary.parse(JSONObject().put("offset", 42).put("title", "A").put("source", source ?: JSONObject.NULL))

    @Test fun `a Spotify album's page sends its offset to the server`() {
        val said = CountDownLatch(1)
        var path = ""
        var sent: JSONObject? = null
        SpotifyReady.opened(album("spotify")) { p, b -> path = p; sent = b; said.countDown() }
        assertTrue("told", said.await(5, TimeUnit.SECONDS))
        assertEquals("/api/spotify/ready", path)
        assertEquals(42L, sent!!.getLong("offset"))
    }

    @Test fun `any other album's page sends nothing`() {
        assertNull(SpotifyReady.body(album("qobuz")))
        assertNull(SpotifyReady.body(album("tidal")))
        assertNull(SpotifyReady.body(album(null)))
    }

    @Test fun `the page never waits for the server's answer`() {
        val held = CountDownLatch(1)
        val at = System.nanoTime()
        SpotifyReady.opened(album("spotify")) { _, _ -> held.await(5, TimeUnit.SECONDS) }
        assertTrue("returned at once", System.nanoTime() - at < 1_000_000_000L)
        held.countDown()
    }

    @Test fun `a failure to reach the server is left unsaid`() {
        val tried = CountDownLatch(1)
        SpotifyReady.opened(album("spotify")) { _, _ -> tried.countDown(); throw java.io.IOException("unreachable") }
        assertTrue(tried.await(5, TimeUnit.SECONDS))
    }
}
