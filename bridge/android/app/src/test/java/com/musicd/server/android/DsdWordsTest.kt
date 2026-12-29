package com.musicd.server.android

import org.junit.Assert.assertEquals
import org.junit.Test

/** A run of DSD's bits (item 726): handed on as whole 32-bit words of each channel, timed from the bytes before them. */
class DsdWordsTest {
    @Test fun wholeWordsOfEachChannelOnly() {
        assertEquals("a chunk of stereo, all of it", 8192, DsdWords.whole(8192, 2, null))
        assertEquals("a part-word waits for the rest", 8184, DsdWords.whole(8191, 2, null))
        assertEquals("mono's words four bytes", 4, DsdWords.whole(7, 1, null))
        assertEquals("nothing short of a word", 0, DsdWords.whole(7, 2, null))
    }

    @Test fun noMoreThanUpToTheCut() {
        // Let go of 2000 bytes a channel on (a run's frame a byte of each channel): 4000 bytes of stereo still to give.
        assertEquals(4000, DsdWords.whole(8192, 2, 4000))
        assertEquals("short of a word past it, the whole words before it", 4000, DsdWords.whole(8192, 2, 4006))
        assertEquals("the cut on a whole word, as each track begins on one", 0, DsdWords.whole(8192, 2, 0))
    }

    @Test fun timedFromTheBytesBefore() {
        // DSD64: 352800 bytes a channel a second.
        assertEquals(0L, DsdWords.timeUs(0, 2822400))
        assertEquals(1_000_000L, DsdWords.timeUs(352800, 2822400))
        assertEquals(500_000L, DsdWords.timeUs(352800, 5644800))
        assertEquals("the 48 kHz family", 1_000_000L, DsdWords.timeUs(384000, 3072000))
    }
}
