package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The Library's bookmarks natively (item 567): read as the server answers (/api/bookmarks), said as the page's
 * public/app/bookmarks.js says them (test/bookmarks-page.test.js holds the page to the same words), saved and deleted as it
 * asks, and the first four covers of a view asked of the Library wall itself.
 */
class BookmarksTest {
    private val answer = JSONObject("""{"bookmarks":[
        {"id":"bm_1","name":"Rock by date","view":{"sort":"year","dir":"desc","seed":1,"played":"any","genre":["Rock"],"source":[],"decade":[]},"at":1},
        {"id":"bm_2","name":"  ","view":{}},
        {"id":"bm_3","name":"Shuffle ↑","view":{"sort":"random","dir":"asc","seed":42,"played":"never","decade":[1970,"!1980"],"letter":["A"]},"at":2},
        {"id":"bm_4","name":"A to Z","view":{"sort":"album","dir":"asc"}}],"max":50}""")

    @Test fun `the list as the server answers it, one with no name passed over`() {
        val list = Bookmarks.parse(answer)
        assertEquals(listOf("bm_1", "bm_3", "bm_4"), list.map { it.id })
        assertEquals(LibraryView(sort = "year", dir = "desc", facets = mapOf("genre" to listOf("Rock"))), list[0].view)
        assertEquals(mapOf("decade" to listOf("1970", "!1980"), "letter" to listOf("A")), list[1].view.facets)
        assertEquals(42, list[1].view.seed)
        assertEquals(emptyList<Bookmark>(), Bookmarks.parse(JSONObject("{}")))
    }

    @Test fun `each said as the page says it`() {
        val (rock, shuffle, az) = Bookmarks.parse(answer)
        assertEquals("Release date ↓ · 1 in Focus", Bookmarks.summary(rock.view))
        assertEquals("Random · 4 in Focus", Bookmarks.summary(shuffle.view))
        assertEquals("Album name ↑", Bookmarks.summary(az.view))
        // Home's tile: the way after the name, none for a random one, nor twice.
        assertEquals("Rock by date ↓", Bookmarks.tile(rock))
        assertEquals("Shuffle ↑", Bookmarks.tile(shuffle))
        assertEquals("A to Z ↑", Bookmarks.tile(az))
        assertEquals("Bookmarked “Rock by date”", Bookmarks.kept("Rock by date"))
        assertEquals("Delete the bookmark “Rock by date”? The albums stay where they are.", Bookmarks.deleteAsk("Rock by date"))
        assertEquals("No bookmarks yet. Set the Library's Focus and Sort, then bookmark it here to come back to it in one tap.", Bookmarks.EMPTY)
        assertEquals(listOf("Name this bookmark", "Rename this bookmark", "Bookmark this view"), listOf(Bookmarks.NAME_TITLE, Bookmarks.RENAME_TITLE, Bookmarks.ADD))
    }

    @Test fun `saved, renamed and deleted as the page asks, never with the name filter`() {
        val seen = ArrayList<Pair<String, JSONObject?>>()
        val t = object : Transport {
            override fun json(method: String, path: String, body: JSONObject?, timeout: Int): JSONObject {
                seen += "$method $path" to body
                return if (path.startsWith("/api/library/albums")) JSONObject("""{"albums":[{"offset":1,"title":"A","image_key":"k1"},{"offset":2,"title":"B"},
                    {"offset":3,"title":"C","image_key":"k3"}],"offset":0,"total":3}""")
                else if (path == "/api/bookmarks" && method == "GET") answer else JSONObject().put("ok", true)
            }
            override fun bytes(path: String, timeout: Int): ByteArray = ByteArray(0)
        }
        val c = ServerClient(ServerAddress("server", 0), transport = t)
        val view = LibraryView(sort = "year", dir = "desc", facets = mapOf("genre" to listOf("Rock")), prefix = "ab")
        assertEquals(3, c.bookmarks().size)
        c.saveBookmark(Bookmarks.body("Rock by date", view))
        c.saveBookmark(Bookmarks.body("Rock, newest", view, "bm_1"))
        c.deleteBookmark("bm_1")
        assertEquals(listOf("k1", "k3"), c.bookmarkCovers(view))
        assertEquals(listOf("GET /api/bookmarks", "POST /api/bookmarks", "POST /api/bookmarks", "POST /api/bookmarks/delete",
            "GET /api/library/albums?offset=0&count=4&sort=year&dir=desc&genre=Rock"), seen.map { it.first })
        val made = seen[1].second!!
        assertEquals("Rock by date", made.getString("name"))
        assertFalse("a new one names no id", made.has("id"))
        val v = made.getJSONObject("view")
        assertEquals(listOf("year", "desc", "any"), listOf(v.getString("sort"), v.getString("dir"), v.getString("played")))
        assertEquals("Rock", v.getJSONArray("genre").getString(0))
        assertFalse("never the name filter", v.has("prefix"))
        assertEquals("bm_1", seen[2].second!!.getString("id"))
        assertEquals("bm_1", seen[3].second!!.getString("id"))
    }

    @Test fun `its screen's route, its Home row and the contract's words`() {
        assertEquals("bookmarks?zone=z%201", ShellRoute.bookmarks("z 1"))
        assertTrue(ShellRoute.BOOKMARKS.startsWith("bookmarks?"))
        assertEquals("Bookmarks", HomeRowsSettings.TITLES["bookmarks"])
        assertEquals(listOf("phone", "downloads", "bookmarks"), HomeRowsSettings.TITLES.keys.take(3))
        assertEquals(listOf("Bookmarks"), Contract.labels["library.bookmarks"])
        assertNull("Home's icon, not a menu row (item 670)", Contract.labels["menu.bookmarks"])
        assertEquals(listOf("Bookmark this view"), Contract.labels["bookmarks.add"])
        assertEquals(listOf("Rename"), Contract.labels["bookmarks.rename"])
        assertEquals(listOf("Delete"), Contract.labels["bookmarks.delete"])
    }
}
