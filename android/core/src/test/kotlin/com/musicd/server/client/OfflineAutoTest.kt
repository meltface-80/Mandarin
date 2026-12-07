package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Offline mode switched on by itself (item 571, Mallard's item 174): three minutes more of the server not found, on screen. */
class OfflineAutoTest {
    private val min = 60_000L

    @Test fun `three minutes more of looks that miss, on screen, switch Offline mode on`() {
        val a = OfflineAuto()
        a.lost(0)
        assertFalse(a.looked(answered = false, now = 10_000, trusted = true))
        assertFalse(a.looked(answered = false, now = 3 * min - 1, trusted = true))
        assertTrue(a.looked(answered = false, now = 3 * min, trusted = true))
        // Once said, not said again: the switch is on, and only switching it off starts it over.
        assertFalse(a.looked(answered = false, now = 4 * min, trusted = true))
        assertEquals(180_000L, OfflineAuto.SWITCH_MS)
    }

    @Test fun `the server found again, the three minutes start over the next time it is lost`() {
        val a = OfflineAuto()
        a.lost(0)
        assertFalse(a.looked(answered = true, now = 2 * min, trusted = true))
        assertFalse(a.looked(answered = false, now = 4 * min, trusted = true), "not counting while online")
        a.lost(5 * min)
        assertFalse(a.looked(answered = false, now = 7 * min, trusted = true))
        assertTrue(a.looked(answered = false, now = 8 * min, trusted = true))
    }

    @Test fun `lost again while counting keeps the first moment`() {
        val a = OfflineAuto()
        a.lost(0)
        a.lost(2 * min)
        assertTrue(a.looked(answered = false, now = 3 * min, trusted = true))
    }

    @Test fun `a look off screen decides nothing, the three minutes start again from it`() {
        val a = OfflineAuto()
        a.lost(0)
        assertFalse(a.looked(answered = false, now = 2 * min, trusted = false))
        assertFalse(a.looked(answered = false, now = 4 * min, trusted = true))
        assertTrue(a.looked(answered = false, now = 5 * min, trusted = true))
    }

    @Test fun `back on screen the count starts afresh, whatever went before it unwatched`() {
        val a = OfflineAuto()
        a.lost(0)
        a.restart(30 * min)
        assertFalse(a.looked(answered = false, now = 30 * min + 500, trusted = true))
        assertTrue(a.looked(answered = false, now = 33 * min, trusted = true))
    }

    @Test fun `Offline mode switched by hand, or the app online, nothing counted`() {
        val a = OfflineAuto()
        a.lost(0)
        a.reset()
        assertFalse(a.looked(answered = false, now = 10 * min, trusted = true))
        a.restart(11 * min)
        assertFalse(a.looked(answered = false, now = 20 * min, trusted = true), "a restart while not counting starts nothing")
    }

    private fun assertFalse(b: Boolean, why: String) = org.junit.Assert.assertFalse(why, b)
}
