package com.musicd.server.client

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The zone picker and the volume sheet in Mallard's look (item 573): the thumb on its track, and the page's numbers. */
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

    @Test fun `the page's zone-picker css draws the same numbers`() {
        val css = listOf("../../public/zone-picker.css", "../public/zone-picker.css", "public/zone-picker.css").map { File(it) }.first { it.exists() }.readText()
        fun rule(sel: String): String { val i = css.indexOf("$sel {"); assertTrue("$sel in zone-picker.css", i >= 0); return css.substring(i, css.indexOf("}", i)) }
        fun px(sel: String, prop: String): Int {
            val m = Regex("(?:^|[\\s;{])$prop:\\s*(\\d+)px").find(rule(sel)); assertTrue("$prop in $sel", m != null); return m!!.groupValues[1].toInt()
        }
        val picker = ".mt-zone-popover, .np-popover.np-device-popover"
        assertEquals(ZonePicker.WIDTH, px(picker, "width"))
        assertEquals(ZonePicker.CORNER, px(picker, "border-radius"))
        assertEquals(ZonePicker.PADDING, px(picker, "padding"))
        assertEquals(ZonePicker.BUTTON_CORNER, px(".zone-all-btn", "border-radius"))
        assertEquals(ZonePicker.BUTTON_TEXT, px(".zone-all-btn", "font-size"))
        assertEquals(ZonePicker.BUTTON_GLYPH, px(".zone-all-btn svg", "width"))
        assertEquals(ZonePicker.CORNER, px(".vol-sheet, .np-popover.vol-sheet", "border-radius"))
        assertEquals(ZonePicker.SPEAKER, px(".vol-readout .vol-icon svg", "width"))
        assertEquals(ZonePicker.LEVEL_TEXT, px(".vol-readout .vol-value", "font-size"))
        assertEquals(ZonePicker.TRACK, px("input.vol-range::-webkit-slider-runnable-track", "height"))
        assertEquals(ZonePicker.THUMB, px("input.vol-range::-webkit-slider-thumb", "width"))
        assertEquals(ZonePicker.STEP, px(".vol-step", "width"))
        assertEquals(ZonePicker.SCALE_TEXT, px(".vol-scale", "font-size"))
        assertTrue("the picker's ground is --picker-bg", rule(picker).contains("background: var(--picker-bg)"))
    }
}
