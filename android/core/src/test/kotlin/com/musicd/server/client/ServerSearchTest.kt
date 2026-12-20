package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Finding Mandarin with nothing typed (item 655): SlimProto's discovery asked and Mandarin's answer read. */
class ServerSearchTest {
    /** An answer as the server makes it (SlimFrames.Discovered): 'E', then each tag, a byte of length and its value. */
    private fun answer(vararg tags: Pair<String, String>): ByteArray {
        val out = java.io.ByteArrayOutputStream()
        out.write('E'.code)
        for ((t, v) in tags) { val b = v.toByteArray(); out.write(t.toByteArray()); out.write(b.size); out.write(b) }
        return out.toByteArray()
    }

    @Test fun `the question is SlimProto's, an e and the tags wanted`() {
        assertEquals("eNAME\u0000JSON\u0000VERS\u0000UUID\u0000", String(ServerSearch.request(), Charsets.US_ASCII))
    }

    @Test fun `Mandarin's answer gives its name and its port, another server's is passed over`() {
        val ours = answer("NAME" to "Mandarin", "JSON" to "3500", "VERS" to "1.3.18", "UUID" to "mandarin")
        assertEquals(ServerSearch.Answer("Mandarin", 3500, "1.3.18"), ServerSearch.parse(ours))
        assertEquals(ServerSearch.Answer("Mandarin", 8080, null), ServerSearch.parse(answer("JSON" to "8080", "UUID" to "mandarin")))
        assertNull("Lyrion Music Server", ServerSearch.parse(answer("NAME" to "LMS", "JSON" to "9000", "UUID" to "0f8a12cc-9e1d")))
        assertNull("a question, not an answer", ServerSearch.parse(ServerSearch.request()))
        assertNull("cut short", ServerSearch.parse(ours, ours.size - 3))
        assertNull("no port", ServerSearch.parse(answer("UUID" to "mandarin", "JSON" to "x")))
    }

    @Test fun `the phone's own server by its id, else the only one`() {
        val a = ServerAddress("192.168.1.20", 3500); val b = ServerAddress("192.168.1.30", 3500)
        assertEquals(b, ServerSearch.choose(listOf(a to "id-a", b to "id-b"), "id-b"))
        assertNull("its own isn't among them", ServerSearch.choose(listOf(a to "id-a"), "id-b"))
        assertEquals(a, ServerSearch.choose(listOf(a to "id-a"), null))
        assertNull("two, nothing to choose by", ServerSearch.choose(listOf(a to "id-a", b to "id-b"), null))
    }

    @Test fun aMoveIsFollowedOnlyToTheServerWithTheIdKept() {
        val was = ServerAddress("192.168.0.248", 3500)
        val moved = ServerAddress("192.168.0.31", 3500)
        val other = ServerAddress("192.168.0.40", 3500)
        assertEquals(moved, ServerSearch.moveTo(was, "id-a", listOf(other to "id-b", moved to "id-a")))
        assertNull("no id kept, nothing to tell it by", ServerSearch.moveTo(was, null, listOf(moved to "id-a")))
        assertNull("another server alone", ServerSearch.moveTo(was, "id-a", listOf(other to "id-b")))
        assertNull("still where it was", ServerSearch.moveTo(was, "id-a", listOf(was to "id-a")))
    }
}
