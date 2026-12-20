package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** An album's Extra as the app reads it (item 662, /api/album/files). */
class AlbumFilesTest {
    private val answer = JSONObject("""{"items":[
        {"id":"aaaa000000000001","kind":"pdf","name":"Booklet","folder":"","bytes":1200,"pages":12},
        {"id":"aaaa000000000002","kind":"image","name":"page 2","folder":"Scans","bytes":4000,"show":"file"},
        {"id":"aaaa000000000003","kind":"image","name":"tray","folder":"Scans","bytes":9000,"show":"jpeg"},
        {"id":"","kind":"image","name":"nameless"},
        {"id":"aaaa000000000004","kind":"video","name":"not ours"}]}""")

    @Test fun `the listing in its order, nothing without an id or of a kind unknown`() {
        val files = AlbumFile.list(answer)
        assertEquals(listOf("Booklet", "page 2", "tray"), files.map { it.name })
        assertTrue(files[0].booklet)
        assertEquals(Booklet("aaaa000000000001", "Booklet", 12), files[0].asBooklet())
        assertFalse(files[1].booklet)
        assertEquals("Scans", files[2].folder)
        assertEquals("jpeg", files[2].show)
        assertEquals(emptyList<AlbumFile>(), AlbumFile.list(JSONObject("{}")))
    }

    @Test fun `three tiles across on a phone, four on a tablet, the count from one`() {
        assertEquals(3, Extra.columns(411))
        assertEquals(4, Extra.columns(600))
        assertEquals("3 of 12", Extra.count(2, 12))
    }

    @Test fun `a picture is asked as the server's JPEG first, then as it is`() {
        val f = AlbumFile.list(answer)[2]
        assertEquals(listOf("/api/album/file/view?offset=7&id=aaaa000000000003", "/api/album/file?offset=7&id=aaaa000000000003"), Extra.viewPaths(7, f))
        assertEquals("/api/album/file/thumb?offset=7&id=aaaa000000000003", Extra.thumbPath(7, f.id))
    }
}
