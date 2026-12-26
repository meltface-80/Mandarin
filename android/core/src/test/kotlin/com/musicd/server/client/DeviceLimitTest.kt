package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A device's volume limit on its page (bug list item 691): read from the server's page, its track 10 to 95 in fives, its change. */
class DeviceLimitTest {
    @Test fun `the limit as the server says it, none where null`() {
        val on = DevicePage(JSONObject("""{"id": "SLIM_1", "kind": "slim", "can_limit_volume": true, "volume_limit": 60}"""))
        assertTrue(on.canLimitVolume)
        assertEquals(60, on.volumeLimit)
        assertTrue(on.limitNote.contains("60%"))
        val off = DevicePage(JSONObject("""{"id": "SLIM_1", "kind": "slim", "can_limit_volume": true, "volume_limit": null}"""))
        assertNull(off.volumeLimit)
        assertFalse("a fixed device has none", DevicePage(JSONObject("""{"id": "U", "kind": "upnp", "can_limit_volume": false}""")).canLimitVolume)
    }

    @Test fun `its track from 10 to 95 in fives`() {
        assertEquals(10, DevicePage.limitAt(0f))
        assertEquals(95, DevicePage.limitAt(1f))
        assertEquals(10, DevicePage.limitAt(-0.4f))
        assertEquals(55, DevicePage.limitAt(0.5f))
        for (l in 10..95 step 5) assertEquals("$l there and back", l, DevicePage.limitAt(DevicePage.limitFrac(l)))
    }

    @Test fun `the change sent, null for none`() {
        assertEquals("""{"volume_limit":60}""", DevicePage.limitPatch(60).toString())
        assertEquals("""{"volume_limit":null}""", DevicePage.limitPatch(null).toString())
        assertEquals("Volume limit: 60%", DevicePage.limitSaid(60))
        assertEquals("No volume limit", DevicePage.limitSaid(null))
    }
}
