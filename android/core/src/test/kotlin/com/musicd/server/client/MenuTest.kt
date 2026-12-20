package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The side menu's words (item 67), as the page's menu-drawer.js and power.js write them. */
class MenuTest {
    private val now = 1_000_000_000_000L

    @Test fun `the Rescan row's line says what the last check was, never what is happening now`() {
        assertEquals("", Menu.rescanSub(null, now))
        assertEquals("Server not ready", Menu.rescanSub(JSONObject("""{"paired":false}"""), now))
        assertEquals("3 albums · checked just now", Menu.rescanSub(JSONObject("""{"paired":true,"index_count":3,"index_built_at":${now - 60_000}}"""), now))
        assertEquals("3 albums · scanning the music folder now", Menu.rescanSub(JSONObject("""{"paired":true,"index_count":3,"library_importing":true,"index_built_at":1}"""), now))
        assertEquals("3 albums · the library moved, checking again shortly", Menu.rescanSub(JSONObject("""{"paired":true,"index_count":3,"library_recheck_pending":true}"""), now))
        assertEquals("No snapshot yet", Menu.rescanSub(JSONObject("""{"paired":true,"index_count":0}"""), now))
    }

    @Test fun `how long ago, rounded as the page rounds`() {
        assertEquals("just now", Menu.ageText(now - 89_000, now))
        assertEquals("2 min ago", Menu.ageText(now - 90_000, now))
        assertEquals("59 min ago", Menu.ageText(now - 59 * 60_000, now))
        assertEquals("1 hour ago", Menu.ageText(now - 60 * 60_000, now))
        assertEquals("47 hours ago", Menu.ageText(now - 47 * 3_600_000L, now))
        assertEquals("2 days ago", Menu.ageText(now - 48 * 3_600_000L, now))
    }

    @Test fun `a rescan's answer, for its toast`() {
        val fresh = Menu.rescan(JSONObject("""{"status":"unchanged","count":12,"services":["Qobuz","Tidal"]}"""))
        assertEquals("Library already up to date — 12 albums · now Qobuz, then Tidal", fresh.text)
        assertFalse(fresh.error); assertFalse(fresh.going)
        assertEquals("Library rescanned — 12 albums (1 new track)", Menu.rescan(JSONObject("""{"status":"updated","albums":12,"added":1}""")).text)
        assertEquals("Library rescanned — 12 albums (4 new tracks)", Menu.rescan(JSONObject("""{"status":"rebuilt","count":12,"added":4}""")).text)
        val scanning = Menu.rescan(JSONObject("""{"status":"scanning"}"""))
        assertEquals("Scanning in the background — new albums appear as it goes", scanning.text)
        assertTrue(scanning.going); assertFalse(scanning.error)
        assertEquals("A scan is already running — you'll hear when it's done", Menu.rescan(JSONObject("""{"status":"busy"}""")).text)
        val gone = Menu.rescan(JSONObject("""{"status":"no-music"}"""))
        assertEquals(Menu.NO_MUSIC, gone.text); assertTrue(gone.error)
        assertEquals("Rescan failed", Menu.rescan(JSONObject("{}")).text)
        assertEquals("importing", Menu.rescan(JSONObject("""{"status":"importing","error":"importing"}""")).text)
    }

    @Test fun `a scan waited for, ended or not`() {
        assertNull(Menu.scanEnded(JSONObject("""{"scan":{"running":true}}""")))
        assertNull(Menu.scanEnded(JSONObject("{}")))
        assertEquals("Library rescanned — 7 albums (2 new tracks)", Menu.scanEnded(JSONObject("""{"index_count":7,"scan":{"running":false,"last":{"status":"updated","added":2}}}"""))!!.text)
        assertTrue(Menu.scanEnded(JSONObject("""{"scan":{"running":false,"last":{"status":"no-music"}}}"""))!!.error)
    }

    @Test fun `Settings' Rescan line opens as it was last seen (item 122)`() {
        // Item 122: opened, the menu's rescan line came in under the rest a moment later; at 11:58 on 21 October, at each opening.
        val status = JSONObject("""{"paired":true,"index_count":7,"index_built_at":1000}""")
        val kept = Menu.keep(status)
        assertEquals("7 albums · checked just now", Menu.rescanSub(Menu.keptStatus(kept), 2000))
        // Never opened, or kept by an older app: nothing, and the line waits for the server.
        assertNull(Menu.keptStatus(null))
        assertNull(Menu.keptStatus("not json"))
        assertNull(Menu.keptStatus(Menu.keep(null)))
        assertEquals("", Menu.rescanSub(null, 2000))
    }

    @Test fun `offline's line, and Shut down only where the server can`() {
        // One line, as the owner asked (item 98): the row's name with On or Off after it.
        assertEquals("Offline Mode - On", Menu.offlineSub(true))
        assertEquals("Offline Mode - Off", Menu.offlineSub(false))
        assertTrue(Menu.canShutDown(null))
        assertFalse(Menu.canShutDown(JSONObject("""{"shutdown":false}""")))
    }

    @Test fun `offline, a tile that needs the server says Offline rather than open on nothing (item 571)`() {
        assertEquals("Offline", Menu.OFFLINE)
        for (tile in listOf("pitchfork", "rescan", "export")) {
            assertTrue(tile, Menu.offlineStops(tile, offline = true))
            assertFalse(tile, Menu.offlineStops(tile, offline = false))
        }
        // Settings' pages, the switch and the power button: open offline as ever (each says for itself what it can't do).
        for (tile in listOf("account", "ui", "downloads", "offline", "power-restart")) assertFalse(tile, Menu.offlineStops(tile, offline = true))
    }
}
