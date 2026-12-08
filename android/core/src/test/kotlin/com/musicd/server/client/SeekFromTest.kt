package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A seek the phone's player can't make, asked of the server from that point instead (item 592, SeekFrom.kt). */
class SeekFromTest {
    private val stream = "http://192.168.0.248:3500/stream/t42.44100-24.flac?s=abc&g=-3.1"

    @Test fun aStreamOfTheServersIsAskedForFromThePoint() {
        assertTrue(SeekFrom.applies(stream))
        assertFalse("Opus away is made from its start only", SeekFrom.applies("http://h:3500/stream/t7?s=x&q=opus"))
        assertFalse("the phone's own file", SeekFrom.applies("file:///data/t42.flac"))
        assertFalse(SeekFrom.applies("http://h:3500/api/image/al-3-0"))
        assertFalse(SeekFrom.applies(null))

        val from = SeekFrom.address(stream, 45.5)
        assertEquals("$stream&ss=45.5", from)
        assertEquals(45.5, SeekFrom.begunAt(from), 0.0)
        // Sent elsewhere again: from the new point, never two.
        assertEquals("$stream&ss=120", SeekFrom.address(from, 120.0))
        assertEquals(stream, SeekFrom.address(from, 0.0))
        assertEquals("http://h/stream/t1.flac?ss=2.25", SeekFrom.address("http://h/stream/t1.flac", 2.25))
        assertEquals("http://h/stream/t1.flac?s=x", SeekFrom.whole("http://h/stream/t1.flac?ss=3&s=x"))
    }

    @Test fun thePositionAndLengthAreTheTracksOwn() {
        val from = SeekFrom.address(stream, 45.0)
        assertEquals(47.5, SeekFrom.position(from, 2500), 1e-9)
        assertEquals(2.5, SeekFrom.position(stream, 2500), 1e-9)
        // Begun part way: the track's length, not what the player makes of the rest.
        assertEquals(171.0, SeekFrom.length(from, 126_000, 171.0), 0.0)
        assertEquals(126.0, SeekFrom.length(stream, 126_000, 171.0), 0.0)
        assertEquals(171.0, SeekFrom.length(stream, -1, 171.0), 0.0)
    }

    @Test fun oneBegunPartWayIsNeverCachedAsTheTrack() {
        assertEquals(42L, SeekFrom.cachedIdOf(stream))
        assertNull(SeekFrom.cachedIdOf(SeekFrom.address(stream, 45.0)))
    }
}
