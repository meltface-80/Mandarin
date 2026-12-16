package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * A track the phone can't play (item 633): its own tries spent, the player waits for the server and starts it again
 * when the server answers; if that start fails through its tries too, with the server answering, the track itself is
 * the trouble and it is skipped, rather than tried for ever. The server away, it waits, however long.
 */
class TrackGiveUpTest {
    private val g = TrackGiveUp()

    @Test fun `the first time a track's tries are spent, the player waits for the server`() {
        assertEquals(TrackGiveUp.Next.WAIT, g.spent("t1", serverAnswers = true))
        assertEquals(TrackGiveUp.Next.WAIT, g.spent("t1", serverAnswers = false))
    }

    @Test fun `started again with the server answering and failing again, the track is skipped`() {
        assertEquals(TrackGiveUp.Next.WAIT, g.spent("t1", serverAnswers = true))
        g.resumed("t1")
        assertEquals(TrackGiveUp.Next.SKIP, g.spent("t1", serverAnswers = true))
        // The next track's trouble is its own: it waits first.
        assertEquals(TrackGiveUp.Next.WAIT, g.spent("t2", serverAnswers = true))
    }

    @Test fun `the server away again, it waits, and skips only once the server answers`() {
        g.resumed("t1")
        assertEquals(TrackGiveUp.Next.WAIT, g.spent("t1", serverAnswers = false))
        g.resumed("t1")
        assertEquals(TrackGiveUp.Next.WAIT, g.spent("t1", serverAnswers = false))
        g.resumed("t1")
        assertEquals(TrackGiveUp.Next.SKIP, g.spent("t1", serverAnswers = true))
    }

    @Test fun `a track that played after its start again is fine, its next trouble waits`() {
        g.resumed("t1")
        g.played()
        assertEquals(TrackGiveUp.Next.WAIT, g.spent("t1", serverAnswers = true))
    }

    @Test fun `another track failing after the start again waits, and no track at all never skips`() {
        g.resumed("t1")
        assertEquals(TrackGiveUp.Next.WAIT, g.spent("t2", serverAnswers = true))
        g.resumed(null)
        assertEquals(TrackGiveUp.Next.WAIT, g.spent(null, serverAnswers = true))
    }
}
