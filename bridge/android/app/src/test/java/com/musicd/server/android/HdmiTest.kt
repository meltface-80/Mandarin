package com.musicd.server.android

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** HDMI as an output (item 551, Hdmi.kt): the channels said and chosen, the name, the words, the rates. */
class HdmiTest {
    @Test fun theMostChannelsSaidUpToEight() {
        assertEquals(8, Hdmi.channelsSaid(intArrayOf(2, 6, 8)))
        assertEquals(6, Hdmi.channelsSaid(intArrayOf(6, 2)))
        assertEquals(8, Hdmi.channelsSaid(intArrayOf(2, 8, 12)))   // more than LPCM over HDMI carries: passed over
    }

    @Test fun noneSaidIsStereo() = assertEquals(2, Hdmi.channelsSaid(intArrayOf()))

    @Test fun channelsAsSaidOrAsChosen() {
        assertEquals(6, Hdmi.channels(6, "auto"))
        assertEquals(8, Hdmi.channels(2, "8"))       // a TV saying stereo, a 7.1 receiver behind it
        assertEquals(2, Hdmi.channels(8, "2"))
        assertEquals(6, Hdmi.channels(6, "5"))       // not a choice: as said
    }

    @Test fun theSinksNameNotThisDevices() {
        assertEquals("DENON-AVR (HDMI)", Hdmi.nameOf("DENON-AVR", "SHIELD Android TV"))
        assertEquals("HDMI", Hdmi.nameOf("SHIELD Android TV", "SHIELD Android TV"))
        assertEquals("HDMI", Hdmi.nameOf("  ", "X"))
        assertEquals("HDMI", Hdmi.nameOf(null, "X"))
    }

    @Test fun layoutsInWords() {
        assertEquals("5.1", Hdmi.layout(6))
        assertEquals("7.1", Hdmi.layout(8))
        assertEquals("Stereo", Hdmi.layout(2))
        assertEquals("4 channels", Hdmi.layout(4))
    }

    @Test fun ratesSaidAndTakenUpTo192() {
        assertEquals(listOf(44100, 48000, 96000), Hdmi.ratesTaken(listOf(44100, 48000, 96000, 384000)) { true })
        assertEquals(listOf(44100, 48000, 88200, 96000, 176400, 192000), Hdmi.ratesTaken(emptyList()) { true })   // none said: any
        assertEquals(listOf(48000), Hdmi.ratesTaken(emptyList()) { it == 48000 })
        assertEquals(emptyList<Int>(), Hdmi.ratesTaken(emptyList()) { throw IllegalArgumentException() })
    }

    @Test fun hdmiTypes() {
        assertTrue(Hdmi.isHdmi(android.media.AudioDeviceInfo.TYPE_HDMI))
        assertTrue(Hdmi.isHdmi(android.media.AudioDeviceInfo.TYPE_HDMI_ARC))
        assertTrue(Hdmi.isHdmi(29))   // eARC
        assertFalse(Hdmi.isHdmi(android.media.AudioDeviceInfo.TYPE_USB_DEVICE))
    }
}
