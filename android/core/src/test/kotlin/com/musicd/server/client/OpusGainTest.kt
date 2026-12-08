package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Test

/** The Opus header's gain given back where it can't clip (item 585): in float, or by the volume, never past full scale. */
class OpusGainTest {
    private fun head(q78: Int) = "OpusHead".toByteArray() + byteArrayOf(1, 2, 0x38, 0x01, 0x80.toByte(), 0xbb.toByte(), 0, 0,
        (q78 and 0xff).toByte(), ((q78 shr 8) and 0xff).toByte(), 0)

    @Test fun `the header's gain is read from the stream's OpusHead, none from anything else`() {
        assertEquals(3.0, OpusGain.db(head(768)), 0.0)
        assertEquals(-1.5, OpusGain.db(head(-384)), 0.0)
        assertEquals(0.0, OpusGain.db(null), 0.0)
        assertEquals(0.0, OpusGain.db("fLaC".toByteArray() + ByteArray(30)), 0.0)
        assertEquals(1.4125, OpusGain.scale(3.0), 0.0001)
        assertEquals(1.0, OpusGain.scale(0.0), 0.0)
    }

    @Test fun `a DAC's own volume is raised by the gain, no higher than its top or 0 dB`() {
        val min = -127 * 256
        assertEquals("−18 dB: all 3 dB given back", -15 * 256, OpusGain.dac(-18 * 256, min, 0, 3.0))
        assertEquals("−1 dB: 1 dB of the 3", 0, OpusGain.dac(-256, min, 0, 3.0))
        assertEquals("at its top: none", 0, OpusGain.dac(0, min, 0, 3.0))
        assertEquals("a DAC whose top is over 0 dB: no further than 0", 0, OpusGain.dac(-512, min, 6 * 256, 3.0))
        assertEquals("a gain under 0 lowers it", -20 * 256, OpusGain.dac(-18 * 256, min, 0, -2.0))
        assertEquals("not under the floor", min, OpusGain.dac(min, min, 0, -2.0))
        assertEquals("no gain, untouched", -9 * 256, OpusGain.dac(-9 * 256, min, 0, 0.0))
    }

    @Test fun `the software volume takes the gain on, never over x1`() {
        assertEquals(0.125 * 1.4125, OpusGain.software(0.125, 3.0), 0.0001)
        assertEquals(1.0, OpusGain.software(0.9, 3.0), 0.0)
        assertEquals(1.0, OpusGain.software(1.0, 3.0), 0.0)
        assertEquals("muted stays muted", 0.0, OpusGain.software(0.0, 3.0), 0.0)
    }

    @Test fun `what was given back, in dB`() {
        assertEquals(3.0, OpusGain.given(0.125, OpusGain.software(0.125, 3.0)), 0.0)
        assertEquals(0.92, OpusGain.given(0.9, 1.0), 0.0)
        assertEquals(0.0, OpusGain.given(1.0, 1.0), 0.0)
        assertEquals(0.0, OpusGain.given(0.0, 0.0), 0.0)
    }
}
