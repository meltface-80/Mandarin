package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A box set's discs as the app reads and splits them (item 659, /api/album `box`). */
class AlbumDiscsTest {
    private fun track(n: Int, disc: Int) = """{"track_id":$n,"title":"T$n","subtitle":"Disc $disc · 3:00","length":180,"disc":$disc}"""
    private val box = Album.parse(JSONObject("""{"album":{"offset":7,"title":"Box of Fire","subtitle":"Aerosmith"},
        "tracks":[${track(1, 1)},${track(2, 1)},${track(3, 2)},${track(4, 3)}],
        "box":[{"n":1,"title":null,"tracks":2,"length":2148,"folder":"CD1","cover":"c1"},
               {"n":2,"title":"Get Your Wings","tracks":1,"length":59,"folder":"CD2","cover":null},
               {"n":3,"title":"Toys in the Attic","tracks":1,"length":0,"folder":null,"cover":null}]}"""))

    @Test fun `its discs are named or Disc n, their line rounded down to whole minutes, the count alone with no length`() {
        assertEquals(listOf("Disc 1", "Get Your Wings", "Toys in the Attic"), box.box.map { it.label })
        assertEquals("Disc 1 · 2 tracks · 35 min", box.box[0].line)
        assertEquals("Disc 2 · 1 track · 0 min", box.box[1].line)
        assertEquals("Disc 3 · 1 track", box.box[2].line)
        assertEquals("c1", box.box[0].cover)
        assertNull(box.box[2].folder)
        assertEquals(listOf(1L, 1L, 2L, 3L), box.tracks.map { it.disc })
    }

    @Test fun `each disc's tracks are numbered from 1 on it, split only when they lie in disc order`() {
        assertEquals(listOf(0, 1), BoxSet.indices(box, 1))
        assertEquals(listOf(3), BoxSet.indices(box, 3))
        assertEquals(listOf(1, 2, 1, 1), box.tracks.indices.map { BoxSet.number(box, it) })
        assertTrue(BoxSet.inOrder(box))
        assertFalse(BoxSet.inOrder(box.copy(tracks = box.tracks.reversed())))
        assertFalse(BoxSet.inOrder(box.copy(box = box.box.take(1))))
    }

    @Test fun `a disc's Extra is its folder's, the box's what lies outside every disc's`() {
        fun f(folder: String, name: String) = AlbumFile(name, "image", name, folder, 1, "file", 0)
        val files = listOf(f("Box Covers", "front"), f("CD1", "cover"), f("CD1/Scans", "back"), f("CD10", "other"), f("", "loose"))
        assertEquals(listOf("cover", "back"), BoxSet.files(files, box.box[0]).map { it.name })
        assertEquals(emptyList<AlbumFile>(), BoxSet.files(files, box.box[2]))
        assertEquals(listOf("front", "CD10", "loose").size, BoxSet.own(files, box.box).size)
        assertEquals("Disc 2 of Box of Fire", BoxSet.of(box.box[1], "Box of Fire"))
    }
}
