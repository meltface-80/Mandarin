package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test

/** The Shelf as rows on an upright phone or tablet (item 569). test/shelf-rows-rule.test.js reads these tables and runs the page's copy. */
class ShelfRowsTest {
    @Test
    fun whereTheRowsAre() {
        // width, height, a phone upright (on), rows (page)
        for ((w, h, phone, rows) in listOf(
            listOf(393, 852, true, true),      // a phone upright (Pixel 8)
            listOf(360, 740, true, true),      // a small phone
            listOf(390, 844, true, true),      // an iPhone upright
            listOf(412, 915, true, true),      // a Galaxy Z Flip opened: a normal phone shape
            listOf(412, 901, true, true),      // a Fold's cover screen
            listOf(430, 932, true, true),      // a large phone
            listOf(540, 1000, true, true),     // the left side of a tablet's split screen
            listOf(852, 393, false, false),    // a phone on its side
            listOf(844, 390, false, false),    // an iPhone on its side
            listOf(400, 560, false, false),    // not half again as tall: near square
            listOf(260, 280, false, false),    // a flip phone's outer screen
            listOf(673, 841, false, false),    // a Fold opened: near square
            listOf(791, 820, false, false),    // a Fold opened, another
            listOf(600, 960, false, true),     // a small tablet upright
            listOf(768, 1024, false, true),    // an iPad mini upright
            listOf(800, 1280, false, true),    // a 10" Android tablet upright
            listOf(820, 1180, false, true),    // an iPad Air upright
            listOf(1024, 1366, false, true),   // an iPad Pro upright
            listOf(1024, 768, false, false),   // a tablet on its side
            listOf(1180, 820, false, false),   // an iPad Air on its side
            listOf(1366, 1024, false, false),  // an iPad Pro on its side
            listOf(1920, 1080, false, false),  // a desktop
        )) {
            assertEquals("$w×$h on", phone, ShelfRows.on(w as Int, h as Int))
            assertEquals("$w×$h page", rows, ShelfRows.page(w, h))
        }
    }

    /** While the shelf spins, the list follows it: the album in front in the middle of the rows shown. */
    @Test
    fun theListFollowsTheShelf() {
        for ((p, n, front) in listOf(
            Triple(0f, 18, 0),
            Triple(6.4f, 18, 6),
            Triple(6.6f, 18, 7),
            Triple(69f, 18, 15),       // spun round the shelf three times and more
            Triple(-1f, 18, 17),       // the shelf turned back past its first album
            Triple(5f, 0, 0),          // nothing on the shelf
        )) assertEquals("p $p of $n", front, ShelfRows.front(p, n))
        for ((front, n, shown, top) in listOf(
            listOf(0, 18, 9, 0),       // the first album: the list at its top
            listOf(7, 18, 9, 3),       // in the middle of the nine shown
            listOf(17, 18, 9, 9),      // the last: the list at its end
            listOf(5, 4, 9, 0),        // a list shorter than the screen
            listOf(6000, 13846, 10, 5995),
        )) assertEquals("front $front of $n, $shown shown", top, ShelfRows.topFor(front, n, shown))
    }

    /** The genre on a row's right edge: the album's commonest (the first of the library's it carries), or none. */
    @Test
    fun whatARowSays() {
        val lib = ShelfLibrary.parse(JSONObject("""{"sig": "s", "genres": [{"name": "Rock", "count": 3}, {"name": "Alternative & Indie", "count": 2}],
            "albums": [
              {"o": 1, "t": "OK Computer", "a": "Radiohead", "g": [1, 0], "b": "R", "y": 1997, "fm": "FLAC 16/44.1"},
              {"o": 2, "t": "Kid A", "a": "Radiohead", "g": [1], "b": "R", "y": null, "fm": "FLAC 24/96"},
              {"o": 3, "t": "Demo", "a": "Nobody", "g": [], "b": "N", "y": 2009, "fm": null}
            ]}"""))!!
        val (ok, kid, demo) = lib.albums
        assertEquals(listOf("Rock", "Alternative & Indie", ""), listOf(ok, kid, demo).map { ShelfRows.genre(lib, it) })
    }
}
