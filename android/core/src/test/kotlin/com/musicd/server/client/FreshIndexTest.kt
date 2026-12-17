package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FreshIndexTest {
    @Test fun builtOnceThenKept() {
        val idx = FreshIndex<List<Int>>()
        var builds = 0
        assertFalse(idx.kept)
        assertEquals(listOf(1), idx.get { builds++; listOf(1) })
        assertTrue(idx.kept)
        assertEquals(listOf(1), idx.get { builds++; listOf(2) })
        assertEquals(1, builds)
        idx.drop()
        assertFalse(idx.kept)
        assertEquals(listOf(2), idx.get { builds++; listOf(2) })
        assertEquals(2, builds)
    }

    /** Item 647: a change landing while it is built (a track finished downloading) leaves that build unkept. */
    @Test fun aBuildAcrossAChangeIsNotKept() {
        val idx = FreshIndex<List<Int>>()
        val before = idx.get { idx.drop(); listOf(1) }
        assertEquals(listOf(1), before)
        assertFalse("the album as it was before the change isn't kept", idx.kept)
        assertEquals(listOf(1, 2), idx.get { listOf(1, 2) })
        assertTrue(idx.kept)
        assertEquals(listOf(1, 2), idx.get { listOf(9) })
    }
}
