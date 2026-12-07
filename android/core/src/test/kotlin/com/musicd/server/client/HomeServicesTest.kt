package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A Qobuz or Tidal section on Home (item 568): the words, the row's parts, its albums as tiles and as the library's, and Settings → Home Screen with it, as the page's home-services.js. */
class HomeServicesTest {
    private val best = HomeRow("svc:qobuz:best-sellers", true, null, "Best Sellers")
    private val rising = HomeRow("svc:tidal:rising", true, null, "Rising")
    private fun ids(rows: List<HomeRow>) = rows.joinToString(",") { it.id }

    @Test fun `a section's row read with its title, and its parts from its id`() {
        val rows = HomeRows.parse(JSONObject("""{"rows":[{"id":"later","on":true},{"id":"svc:qobuz:best-sellers","on":true,"service":"qobuz","tab":"best-sellers","title":"Best Sellers"}]}"""))
        assertNull(rows[0].title)
        assertEquals(best, rows[1])
        assertEquals(HomeSection("qobuz", "best-sellers", "Best Sellers"), HomeServices.section(rows[1]))
        assertEquals(HomeSection("tidal", "rising", "Rising"), HomeServices.section(rising))
        assertNull(HomeServices.section(rows[0]))
        assertNull(HomeServices.section(HomeRow("svc:spotify:x", true, null, "X")))
        assertNull(HomeServices.section(HomeRow("svc:qobuz:best-sellers", true, null, null)))
        assertEquals(best.id, HomeServices.id(HomeSection("qobuz", "best-sellers", "Best Sellers")))
        assertTrue(HomeServices.isSection("svc:tidal:new-releases"))
        assertFalse(HomeServices.isSection("later"))
    }

    @Test fun `the words - Add to Home, what it says, the section's name in the list the pill's, the service before it only where two share it`() {
        assertEquals("Add to Home", HomeServices.ADD)
        assertEquals("“Best Sellers” added to Home", HomeServices.added("Best Sellers", false))
        assertEquals("“Best Sellers” is on Home already", HomeServices.added("Best Sellers", true))
        val qNew = HomeRow("svc:qobuz:new-releases", true, null, "New Releases")
        val tNew = HomeRow("svc:tidal:new-releases", true, null, "new releases ")
        assertEquals(mapOf(best.id to "Best Sellers", rising.id to "Rising"), HomeServices.names(listOf(HomeRow("later", true, null), best, rising)))
        assertEquals(mapOf(qNew.id to "Qobuz New Releases", tNew.id to "Tidal new releases", best.id to "Best Sellers"), HomeServices.names(listOf(qNew, tNew, best)))
    }

    @Test fun `a section's albums as Home's and the walls' tiles, then as the library's once the server has made them its rows`() {
        val albums = listOf(ServiceAlbum("qobuz", "a1", "One", "", "X", "https://img/1.jpg", false), ServiceAlbum("qobuz", "a2", "Two", "Deluxe", "Y", null, true),
            ServiceAlbum("qobuz", "a3", "Three", "", "Z", null, false))
        val tiles = albums.mapIndexed { i, a -> HomeServices.summary(a, i) }
        assertEquals(AlbumSummary(-1_000_000L, "One", "X", "https://img/1.jpg", null, null, null, "qobuz"), tiles[0])
        assertEquals("Two Deluxe", tiles[1].title)
        assertTrue("under the library's, apart from a phone's", tiles.all { it.offset < 0 } && tiles.map { it.offset }.toSet().size == 3)
        assertEquals(listOf(0, 1, 2), tiles.map { HomeServices.placeOf(it.offset) })
        // Chosen: Three then One; the server made One and Three its rows, Two it couldn't.
        val got = HomeServices.resolved(listOf(tiles[2], tiles[0], tiles[1]), albums, mapOf("a1" to 41L, "a3" to 43L))
        assertEquals(listOf(43L to "Three", 41L to "One"), got.map { it.offset to it.title })
        assertEquals(listOf("play_now", "queue", "select"), HomeServices.PAGE)
    }

    @Test fun `what Add to Home sends, and where a section's albums are read`() {
        assertEquals(JSONObject("""{"service":"tidal","tab":"rising","title":"Rising"}""").toString(), HomeServices.addBody("tidal", ServiceTab("rising", "Rising", "featured")).toString())
        assertEquals("/api/qobuz/new-releases?days=30", HomeServices.path(HomeSection("qobuz", "new-releases", "New Releases")))
        assertEquals("/api/tidal/featured?type=rising", HomeServices.path(HomeSection("tidal", "rising", "Rising")))
        assertEquals(ServiceTab("best-sellers", "Best Sellers", "featured"), HomeServices.tab(HomeSection("qobuz", "best-sellers", "Best Sellers")))
        assertEquals("new-releases", HomeServices.tab(HomeSection("qobuz", "new-releases", "New Releases")).kind)
        assertEquals(40, HomeServices.ROW)
    }

    @Test fun `a carousel - the first forty, or what it says where there are none`() {
        val many = (1..50).map { ServiceAlbum("qobuz", "$it", "A$it", "", "B", null, false) }
        assertEquals(40, HomeServices.carousel(many).size)
        assertEquals("No albums found.", HomeServices.EMPTY)
        assertEquals("Connect your Qobuz account in Settings to browse Qobuz.", HomeServices.failure("qobuz", "Not signed in to Qobuz"))
        assertEquals("Couldn’t load.", HomeServices.failure("tidal", "HTTP 500"))
    }

    @Test fun `Settings → Home Screen lists a section by the pill's name, moved past and switched as the rest`() {
        val rows = listOf(HomeRow("later", true, null), best, HomeRow("soon", true, null), rising, HomeRow("history", false, null))
        val listed = HomeRowsSettings.listed(rows, 0)
        assertEquals("later,svc:qobuz:best-sellers,svc:tidal:rising,history", listed.joinToString(",") { it.id })
        assertEquals(ListedRow("svc:qobuz:best-sellers", "Best Sellers", null, true), listed[1])
        assertEquals("Rising", listed[2].name)
        // Moved: past the row the list doesn't show, as the page's drag.
        assertEquals("later,rising,soon,best,history", ids(HomeRowsSettings.swapped(rows, best.id, 1)).replace("svc:qobuz:best-sellers", "best").replace("svc:tidal:rising", "rising"))
        assertEquals("best,later,soon,rising,history", ids(HomeRowsSettings.swapped(rows, best.id, -1)).replace("svc:qobuz:best-sellers", "best").replace("svc:tidal:rising", "rising"))
        // Switched off: saved off (the server forgets it); the layout made whole keeps it as the server said.
        assertFalse(HomeRowsSettings.switched(rows, rising.id, false)[3].on)
        assertEquals(ids(rows), ids(HomeRowsSettings.complete(rows, listOf("later", "history"))))
        assertEquals(JSONObject("""{"rows":[{"id":"svc:qobuz:best-sellers","on":true}]}""").toString(), HomeRowsSettings.body(listOf(best)).toString())
    }
}
