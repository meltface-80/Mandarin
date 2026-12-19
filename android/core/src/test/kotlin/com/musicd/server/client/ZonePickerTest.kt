package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The zone picker and the volume sheet in Mallard's look (item 573): the thumb on its track. */
class ZonePickerTest {
    private val near = 0.001f

    @Test fun `the thumb never hangs off either end of its track`() {
        val w = 200f; val t = ZonePicker.THUMB.toFloat()
        assertEquals("empty: its edge on the track's start", t / 2, ZonePicker.thumbCentre(0.0, w, t), near)
        assertEquals("full: its edge on the track's end", w - t / 2, ZonePicker.thumbCentre(1.0, w, t), near)
        assertEquals("half way", w / 2, ZonePicker.thumbCentre(0.5, w, t), near)
        assertEquals("past either end, held to it", t / 2, ZonePicker.thumbCentre(-0.4, w, t), near)
        assertEquals(w - t / 2, ZonePicker.thumbCentre(1.7, w, t), near)
        assertEquals("a track no wider than the thumb: the thumb on its middle", t / 2, ZonePicker.thumbCentre(0.8, 10f, t), near)
    }

    @Test fun `a finger on the track reads the level under the thumb's centre`() {
        val w = 300f; val t = ZonePicker.THUMB.toFloat()
        for (f in listOf(0.0, 0.25, 0.42, 1.0)) assertEquals(f, ZonePicker.fractionAt(ZonePicker.thumbCentre(f, w, t), w, t), 1e-6)
        assertEquals("before the first half thumb: empty", 0.0, ZonePicker.fractionAt(3f, w, t), 1e-9)
        assertEquals("past the last: full", 1.0, ZonePicker.fractionAt(w + 40f, w, t), 1e-9)
        assertEquals("a track no wider than the thumb reads empty", 0.0, ZonePicker.fractionAt(5f, 20f, t), 1e-9)
    }
}
