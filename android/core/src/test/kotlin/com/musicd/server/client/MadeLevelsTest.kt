package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

/**
 * The volume Mandarin makes in a run it sends Mandarin Bridge for Android (MadeLevels, item 727): the level the Bridge
 * asks, worked out from audg's gain as the server works out the level it makes a run at (SlimLevel.Of, cubic: the
 * server's test/slimproto-server-volume-curve.test.js has the same numbers), so what was made at the level asked is
 * handed on untouched, a gain of exactly 1; what was made at another, scaled by the one over the other, from the frame
 * the server said.
 */
class MadeLevelsTest {
    @Before fun clean() = MadeLevels.clear()

    @Test
    fun the_level_for_a_gain_is_the_servers_the_gain_cubed() {
        assertEquals("10%: −60 dB", 66L, MadeLevels.cubed(6554))
        assertEquals("50%: −18 dB", 8192L, MadeLevels.cubed(32768))
        assertEquals(65536L, MadeLevels.cubed(65536))
        assertEquals("the least there is", 1L, MadeLevels.cubed(1))
        assertEquals("silent", 0L, MadeLevels.cubed(0))
    }

    @Test
    fun what_was_made_at_the_level_asked_is_untouched() {
        MadeLevels.asked(6554)
        MadeLevels.begin(3, 66)
        assertEquals(1.0 to Long.MAX_VALUE, MadeLevels.gainAt(3, 0))
        assertEquals(1.0, MadeLevels.gainAt(3, 1_000_000).first, 0.0)
    }

    @Test
    fun a_move_scales_what_was_made_before_it_until_the_frame_made_at_the_new_level() {
        MadeLevels.asked(6554)
        MadeLevels.begin(4, 66)
        MadeLevels.asked(32768)                        // turned up to 50%
        MadeLevels.made(4, 44100, 8192)                // made at it from 1 s into the run
        val (held, until) = MadeLevels.gainAt(4, 100)
        assertEquals("what was held scaled up by the difference", 8192.0 / 66, held, 1e-12)
        assertEquals(44100L, until)
        assertEquals("from there, untouched", 1.0 to Long.MAX_VALUE, MadeLevels.gainAt(4, 44100))
    }

    @Test
    fun muted_it_is_silent() {
        MadeLevels.begin(5, 8192)
        MadeLevels.asked(0)
        assertEquals(0.0, MadeLevels.gainAt(5, 0).first, 0.0)
    }

    @Test
    fun a_run_is_found_by_its_formats_id_only_where_it_was_made_at_a_level() {
        MadeLevels.begin(7, 66)
        assertEquals(7, MadeLevels.serialOf(MadeLevels.RUN + "7"))
        assertNull("a run not made at a level", MadeLevels.serialOf(MadeLevels.RUN + "8"))
        assertNull(MadeLevels.serialOf(null))
        assertNull(MadeLevels.serialOf("1"))
    }

    @Test
    fun a_runs_serial_and_level_are_read_from_its_address() {
        val uri = "http://192.168.1.2:8080/stream/slim/SLIM_0200/12.pcm?lv=66&s=ab12#pcm=s32le:44100:2"
        assertEquals(12, MadeLevels.serialIn(uri))
        assertEquals(66L, MadeLevels.levelIn(uri))
        assertNull("a run made as it is says no level", MadeLevels.levelIn("http://h/stream/slim/X/3.pcm?s=ab#pcm=s24le:96000:2"))
        assertNull("not a run", MadeLevels.serialIn("http://h/stream/t12.44100-24.flac"))
        assertEquals("never past full scale", 65536L, MadeLevels.levelIn("http://h/x/4.pcm?lv=99999"))
    }

    @Test
    fun made_again_from_its_start_all_said_before_no_longer_holds() {
        MadeLevels.asked(32768)
        MadeLevels.begin(9, 66)
        MadeLevels.made(9, 1000, 100)
        MadeLevels.made(9, 0, 8192)
        assertEquals(1.0 to Long.MAX_VALUE, MadeLevels.gainAt(9, 5000))
    }
}
