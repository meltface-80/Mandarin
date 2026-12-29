package com.musicd.server.android

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The cut (item 741): a run let go of from a frame on hands nothing from it on; too late, it says so and nothing changes. */
class RunCutsTest {
    @Test fun nothingCutHandsAllOn() {
        val c = RunCuts()
        assertEquals(4410, c.take(3, 4410))
        assertEquals(4410, c.take(3, 4410))
        assertNull(c.endOf(3))
    }

    @Test fun cutHandsOnToItsFrameAndNoFurther() {
        val c = RunCuts()
        c.begun(3)
        assertEquals(4410, c.take(3, 4410))
        assertTrue("ahead of what is handed on", c.cut(3, 10000))
        assertEquals(10000L, c.endOf(3))
        assertEquals(4410, c.take(3, 4410))
        assertEquals("to its frame", 10000 - 8820, c.take(3, 4410))
        assertEquals("then nothing", 0, c.take(3, 4410))
        assertEquals("another run untouched", 4410, c.take(4, 4410))
    }

    @Test fun tooLateOnceAFrameFromItIsHandedOn() {
        val c = RunCuts()
        c.begun(3)
        c.take(3, 10001)
        assertFalse(c.cut(3, 10000))
        assertNull("nothing changed", c.endOf(3))
        assertEquals(4410, c.take(3, 4410))
        assertTrue("its last frame handed on, none from it: in time", RunCuts().also { it.take(5, 10000) }.cut(5, 10000))
    }

    @Test fun tooLateWithinItsMargin() {
        val c = RunCuts()
        c.take(3, 5000)
        assertFalse(c.cut(3, 10000, margin = 5001))
        assertTrue(c.cut(3, 10000, margin = 5000))
    }

    @Test fun begunAgainCountsFromItsStart() {
        val c = RunCuts()
        c.take(3, 20000)
        c.begun(3)
        assertTrue(c.cut(3, 10000))
        assertEquals(10000, c.take(3, 20000))
    }
}
