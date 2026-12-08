package com.musicd.server.client

import org.json.JSONObject
import org.junit.Test
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull

/** Mandarin OS's row on Settings → Updates (item 589), worded as the page's os-update.js words it. */
class OsUpdatesTest {
    private fun os(more: String): JSONObject {
        val o = JSONObject("""{"os":true,"asks":true,"version":"0.1.19","available":null,"state":"idle","progress":null,"said":"","error":"","checked":""}""")
        val m = JSONObject("{$more}")
        for (k in m.keys()) o.put(k, m.get(k))
        return o
    }

    @Test
    fun rowsAsMandarinOSSaysItsUpdateStands() {
        assertNull("not Mandarin OS: no row", OsUpdates.row(JSONObject("""{"os":false}""")))
        assertNull(OsUpdates.row(null))
        var r = OsUpdates.row(os(""""x":0"""))!!
        assertEquals(listOf("Mandarin OS v0.1.19", UpdateCheck.CHECK, UpdateCheck.UP_TO_DATE, false), listOf(r.name, r.words, r.checked, r.canUpdate))
        r = OsUpdates.row(os(""""available":"0.1.20""""))!!
        assertEquals(listOf<Any?>(UpdateCheck.AVAILABLE, true, false, null), listOf(r.words, r.canUpdate, r.busy, r.why))
        r = OsUpdates.row(os(""""state":"downloading","progress":40,"said":"Downloading Mandarin OS 0.1.20""""))!!
        assertEquals(listOf<Any?>(OsUpdates.UPDATING, false, true, "Downloading Mandarin OS 0.1.20 (40%)"), listOf(r.words, r.canUpdate, r.busy, r.why))
        r = OsUpdates.row(os(""""state":"restarting","said":"Starting again on Mandarin OS 0.1.20""""))!!
        assertEquals(listOf<Any?>(OsUpdates.RESTARTING, true), listOf(r.words, r.busy))
        r = OsUpdates.row(os(""""state":"failed","available":"0.1.20","error":"not signed""""))!!
        assertEquals(listOf<Any?>(OsUpdates.RETRY, true, "not signed"), listOf(r.words, r.canUpdate, r.why))
        r = OsUpdates.row(os(""""error":"GitHub couldn't be reached""""))!!
        assertEquals(listOf<Any?>(UpdateCheck.CHECK, UpdateCheck.FAILED, "GitHub couldn't be reached"), listOf(r.words, r.checked, r.why))
        r = OsUpdates.row(os(""""asks":false"""))!!
        assertEquals(listOf<Any?>(OsUpdates.BY_HAND, false, OsUpdates.ONCE), listOf(r.words, r.canUpdate, r.why))
    }

    @Test
    fun aCheckSaysWhatItFound() {
        assertEquals(UpdateCheck.AVAILABLE, OsUpdates.answer(JSONObject().put("ok", true).put("os", os(""""available":"0.1.20""""))))
        assertEquals(UpdateCheck.UP_TO_DATE, OsUpdates.answer(JSONObject().put("ok", true).put("os", os(""""x":0"""))))
        assertEquals(UpdateCheck.FAILED, OsUpdates.answer(JSONObject().put("error", "Mandarin OS didn't answer").put("os", os(""""x":0"""))))
        assertEquals(UpdateCheck.FAILED, OsUpdates.answer(null))
    }
}
