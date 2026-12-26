package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Settings → Music folders' CD drive line and the Held CDs screen (CD-5 of todo.md). */
class CdHeldTest {
    private val answer = JSONObject("""{"drives":[{"device":"/dev/sr0","model":"PIONEER BD-RW BDR-XD07","doing":"Reading track 3 of 12"}],
        "held":[{"id":"abc_-.","why":"MusicBrainz has 2 releases with this disc, not all the same album","tracks":4,"toc":"1 4 240 33 83 123 178",
          "cd_text":{"title":"Spun Silver","performer":"The Lathes"},
          "found":[{"mbid":"r-1","title":"Spun Silver","artist":"The Lathes","date":"1999-03-01","country":"GB","label":"Swarf","catalog":"LATHE 7",
                    "barcode":"5012345678900","format":"CD","tracks":["Groove: One","Burr","Chatter","Run Out"]}],
          "files":[{"file":"01.flac","title":"Groove One","accuraterip":"accurate (confidence 12)","pre_emphasis":false},
                   {"file":"02.flac","title":"Track 2","accuraterip":"","pre_emphasis":false}]},
         {"id":"x","why":"MusicBrainz doesn't know the disc","tracks":1,"cd_text":{"title":null,"performer":null},"found":[],"files":[]}]}""")

    @Test fun `the drive's doing, each held CD named by its CD-Text with why and the releases found`() {
        val s = CdHeld.parse(answer)
        assertEquals("PIONEER BD-RW BDR-XD07: Reading track 3 of 12", CdHeld.doing(s))
        assertEquals("CD drive: waiting for a CD", CdHeld.doing(CdState(listOf(CdDrive("/dev/sr0", "", "")), emptyList())))
        assertEquals("No CD drive is plugged in", CdHeld.doing(CdState(emptyList(), emptyList())))
        assertEquals("Held CDs (2)", CdHeld.heldRow(s.held.size))
        val h = s.held[0]
        assertEquals("abc_-.", h.id)
        assertEquals("The Lathes — Spun Silver · 4 tracks", h.name)
        assertEquals("MusicBrainz has 2 releases with this disc, not all the same album", h.why)
        assertEquals(listOf("Groove One", "Track 2"), h.titles)
        val r = h.found.single()
        assertEquals("The Lathes — Spun Silver", r.name)
        assertEquals("1999-03-01 · GB · Swarf · LATHE 7 · CD · 5012345678900", r.line)
        assertEquals(listOf("Groove: One", "Burr", "Chatter", "Run Out"), r.tracks)
        assertEquals("A CD with no names on it · 1 track", s.held[1].name)
        assertTrue(s.held[1].found.isEmpty())
    }

    @Test fun `a search's releases, and what filing, searching and deleting send`() {
        val found = CdHeld.found(JSONObject("""{"found":[{"mbid":"s-4","title":"Spun Silver","artist":"The Lathes","date":"","country":"US","label":"","catalog":"","barcode":"","format":"CD","tracks":[]}]}"""))
        assertEquals("US · CD", found.single().line)
        val asRelease = CdHeld.fileBody("abc", "s-4")
        assertEquals(listOf("abc", "s-4", false), listOf(asRelease.getString("id"), asRelease.getString("mbid"), asRelease.has("as_is")))
        val asIs = CdHeld.fileBody("abc", null)
        assertEquals(listOf("abc", true, false), listOf(asIs.getString("id"), asIs.getBoolean("as_is"), asIs.has("mbid")))
        val search = CdHeld.searchBody("abc", " The Lathes ", "Spun Silver ")
        assertEquals(listOf("abc", "The Lathes", "Spun Silver"), listOf(search.getString("id"), search.getString("artist"), search.getString("album")))
        assertFalse(CdHeld.canSearch(" ", ""))
        assertTrue(CdHeld.canSearch("", "Spun"))
        assertTrue(CdHeld.held(JSONObject("""{"ok":true,"held":[]}""")).isEmpty())
        assertEquals("Filed in /data/Storage/Internal/CD Rips/The Lathes/Spun Silver (1998)", CdHeld.filed("/data/Storage/Internal/CD Rips/The Lathes/Spun Silver (1998)"))
    }
}
