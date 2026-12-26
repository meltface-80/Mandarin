package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A Squeezelite's or a Mandarin Bridge's start-up volume on its page (bug list item 711): read, its track 5 to 100 in fives, its change. */
class StartupVolumeTest {
    @Test fun `the start-up volume as the server says it, none where null`() {
        val on = DevicePage(JSONObject("""{"id": "SLIM_1", "kind": "slim", "can_startup_volume": true, "startup_volume": 10}"""))
        assertTrue(on.canStartupVolume)
        assertEquals(10, on.startupVolume)
        assertNull(DevicePage(JSONObject("""{"id": "SLIM_1", "kind": "slim", "can_startup_volume": true, "startup_volume": null}""")).startupVolume)
        assertFalse("fixed: none", DevicePage(JSONObject("""{"id": "SLIM_1", "kind": "slim", "can_startup_volume": false}""")).canStartupVolume)
    }

    @Test fun `its track from 5 to 100 in fives`() {
        assertEquals(5, DevicePage.startupAt(0f))
        assertEquals(100, DevicePage.startupAt(1f))
        assertEquals(5, DevicePage.startupAt(-1f))
        for (v in 5..100 step 5) assertEquals("$v there and back", v, DevicePage.startupAt(DevicePage.startupFrac(v)))
    }

    @Test fun `the change sent`() {
        assertEquals("""{"startup_volume":10}""", DevicePage.startupPatch(10).toString())
        assertEquals("Start-up volume: 10%", DevicePage.startupSaid(10))
    }
}
