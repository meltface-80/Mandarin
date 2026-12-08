package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.io.ByteArrayOutputStream

class PhonePathReportTest {
    private fun opusHead(q78: Int): ByteArray = ByteArray(19).also { h ->
        "OpusHead".toByteArray(Charsets.US_ASCII).copyInto(h)
        h[8] = 1; h[9] = 2
        h[12] = 0x80.toByte(); h[13] = 0xbb.toByte()   // 48000
        h[16] = (q78 and 0xff).toByte(); h[17] = ((q78 shr 8) and 0xff).toByte()
    }

    private fun le32(n: Int) = byteArrayOf(n.toByte(), (n shr 8).toByte(), (n shr 16).toByte(), (n shr 24).toByte())

    private fun opusTags(vararg comments: String): ByteArray = ByteArrayOutputStream().apply {
        write("OpusTags".toByteArray(Charsets.US_ASCII))
        val vendor = "Lavf62".toByteArray(Charsets.US_ASCII)
        write(le32(vendor.size)); write(vendor)
        write(le32(comments.size))
        for (c in comments) { val b = c.toByteArray(Charsets.UTF_8); write(le32(b.size)); write(b) }
    }.toByteArray()

    @Test fun theHeaderGainTheDecoderIsHanded() {
        assertEquals(3.0, PhonePathReport.headerGainDb(opusHead(768))!!, 0.0)
        assertEquals(-1.0, PhonePathReport.headerGainDb(opusHead(-256))!!, 0.0)
        assertEquals(0.0, PhonePathReport.headerGainDb(opusHead(0))!!, 0.0)
        assertNull(PhonePathReport.headerGainDb("OggS".toByteArray() + ByteArray(20)))
        assertNull(PhonePathReport.headerGainDb(null))
    }

    @Test fun theChainsMarkInTheTags() {
        val start = "OggS....".toByteArray() + opusHead(768) + "OggS....".toByteArray() + opusTags("TITLE=Over", "MANDARIN=f64", "ARTIST=A")
        assertEquals("MANDARIN=f64", PhonePathReport.made(start))
        assertNull(PhonePathReport.made(opusTags("TITLE=Over")))
        // The words in a title are not the mark.
        assertNull(PhonePathReport.made(opusTags("TITLE=MANDARIN=f64 and more words than a mark could ever be, a title whose length is far over two hundred: " + "x".repeat(200))))
        assertNull(PhonePathReport.made("MANDARIN=f64".toByteArray()))
    }

    @Test fun whatTheServerReads() {
        val j = PhonePathReport.toJson(PhonePathReport.Heard(12, true, 5_000_000, "ab".repeat(32), "libopus", "float", 48000, 2, 3.0, "MANDARIN=f64", -6.5, false, 48000, 0, true))
        assertEquals(12L, j.getLong("track_id"))
        assertEquals("opus", j.getString("form"))
        assertEquals(5_000_000L, j.getLong("bytes"))
        assertEquals("ab".repeat(32), j.getString("sha256"))
        assertEquals("libopus", j.getString("decoder"))
        assertEquals("float", j.getString("pcm"))
        assertEquals(48000, j.getInt("rate"))
        assertEquals(3.0, j.getDouble("header_gain_db"), 0.0)
        assertEquals("MANDARIN=f64", j.getString("made"))
        assertEquals(-6.5, j.getDouble("gain_db"), 0.0)
        assertEquals("android", j.getString("out"))
        assertEquals(true, j.getBoolean("dsp"))
        val flac = PhonePathReport.toJson(PhonePathReport.Heard(7, false, 1000, null, null, "16", 44100, 2, null, null, null, true, 44100, 24, false))
        assertEquals("original", flac.getString("form"))
        assertEquals(true, flac.isNull("sha256"))
        assertEquals(true, flac.isNull("header_gain_db"))
        assertEquals(0.0, flac.getDouble("gain_db"), 0.0)
        assertEquals("usb", flac.getString("out"))
        assertEquals(24, flac.getInt("out_bits"))
        assertEquals(true, flac.isNull("gain_by"))
        assertEquals(0L, flac.getLong("clipped"))
        val usb = PhonePathReport.toJson(PhonePathReport.Heard(12, true, 5_000_000, null, "libopus", "float", 48000, 2, 3.0, null, null, true, 48000, 24, false,
            gainBy = OpusGain.DAC, gainBackDb = 1.5, clipped = 42))
        assertEquals("dac", usb.getString("gain_by"))
        assertEquals(1.5, usb.getDouble("gain_back_db"), 0.0)
        assertEquals(42L, usb.getLong("clipped"))
    }

    @Test fun theDecodersPcmAndTheUsbDriversFormat() {
        assertEquals("float", PhonePathReport.pcm(4, 4, 2, 0x15, 0x16))
        assertEquals("16", PhonePathReport.pcm(2, 4, 2, 0x15, 0x16))
        assertEquals("24", PhonePathReport.pcm(0x15, 4, 2, 0x15, 0x16))
        assertNull(PhonePathReport.pcm(99, 4, 2, 0x15, 0x16))
        assertEquals(44100 to 24, PhonePathReport.usb("44100/24"))
        assertNull(PhonePathReport.usb("dsd64"))
        assertNull(PhonePathReport.usb(null))
    }

    @Test fun theSha256OfThePartsInOrder() {
        val parts = sequenceOf({ "a".byteInputStream() }, { "bc".byteInputStream() })
        assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" to 3L, PhonePathReport.sha256(parts))
    }
}
