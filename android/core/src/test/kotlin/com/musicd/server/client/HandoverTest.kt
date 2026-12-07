package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** The queue goes with the phone, home and away (bug list item 570). */
class HandoverTest {
    @Test fun `only leaving home takes a zone's music - never the app opened already away`() {
        val now = 50_000_000L
        assertTrue(Handover.leaving(now - 30_000, now))
        assertTrue(Handover.leaving(now - Handover.LEFT_MS, now))
        assertFalse(Handover.leaving(0, now))
        assertFalse(Handover.leaving(now - Handover.LEFT_MS - 1, now))
        assertFalse(Handover.leaving(now + 5_000, now))
    }

    @Test fun `the room kept for home is asked with, trimmed - none, none named`() {
        assertEquals("RINCON_A", Handover.ask(" RINCON_A ").getString("room"))
        assertFalse(Handover.ask("").has("room"))
        assertFalse(Handover.ask(null).has("room"))
    }

    @Test fun `the switches - their defaults, as the server answers them`() {
        assertEquals(Handover.Prefs(out = true, stopHome = false, back = true, homeRoom = ""), Handover.Prefs.parse(JSONObject("{}")))
        val p = Handover.Prefs.parse(JSONObject("""{"out":false,"stopHome":true,"in":false,"homeRoom":"RINCON_A","lastZone":"x"}"""))
        assertEquals(Handover.Prefs(out = false, stopHome = true, back = false, homeRoom = "RINCON_A"), p)
        assertEquals(p, Handover.Prefs.parse(p.json()))
    }

    @Test fun `the default home zone - the last that played first, then every zone but this phone's own`() {
        val zones = listOf(Choice("RINCON_A", "Kitchen"), Choice("PHONE_abc", "This phone"), Choice("PHONE_def", "FiiO R7"), Choice("", "?"), Choice("UPNP_x", "WiiM"))
        val c = Handover.homeChoices(zones, "phone_ABC")
        assertEquals(listOf("", "RINCON_A", "PHONE_def", "UPNP_x"), c.map { it.value })   // another phone at home is a zone
        assertEquals("Last playing zone", c[0].words)
        assertEquals(listOf("", "RINCON_A", "PHONE_abc", "PHONE_def", "UPNP_x"), Handover.homeChoices(zones, null).map { it.value })
    }

    @Test fun `a busy home zone is named, and the queue said to stay`() {
        assertEquals("Kitchen is playing, so your queue stayed on This phone.", Handover.stayed("Kitchen is playing."))
    }

    @Test fun `each note one line on a phone, and no switch starts anything playing`() {
        for ((k, v) in Handover.WORDS) if (k.contains('.')) assertTrue("$k: ${v.length}", v.length <= 58)
        for ((k, v) in Handover.WORDS) assertFalse(k, v.contains("starts playing"))
    }
}
