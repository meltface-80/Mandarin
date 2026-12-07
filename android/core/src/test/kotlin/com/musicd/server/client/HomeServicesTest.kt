package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A Qobuz or Tidal section on Home (item 568): the words, the row's parts, and Settings → Home Screen with it, as the page's home-services.js. */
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

    @Test fun `the words - Add to Home, what it says, the section's name in the list`() {
        assertEquals("Add to Home", HomeServices.ADD)
        assertEquals("“Best Sellers” added to Home", HomeServices.added("Best Sellers", false))
        assertEquals("“Best Sellers” is on Home already", HomeServices.added("Best Sellers", true))
        assertEquals("New Releases · Qobuz", HomeServices.listed("New Releases", "qobuz"))
        assertEquals("New Releases · Tidal", HomeServices.listed("New Releases", "tidal"))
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

    @Test fun `Settings → Home Screen lists a section by its name and service, moved past and switched as the rest`() {
        val rows = listOf(HomeRow("later", true, null), best, HomeRow("soon", true, null), rising, HomeRow("history", false, null))
        val listed = HomeRowsSettings.listed(rows, 0)
        assertEquals("later,svc:qobuz:best-sellers,svc:tidal:rising,history", listed.joinToString(",") { it.id })
        assertEquals(ListedRow("svc:qobuz:best-sellers", "Best Sellers · Qobuz", null, true), listed[1])
        assertEquals("Rising · Tidal", listed[2].name)
        // Moved: past the row the list doesn't show, as the page's drag.
        assertEquals("later,rising,soon,best,history", ids(HomeRowsSettings.swapped(rows, best.id, 1)).replace("svc:qobuz:best-sellers", "best").replace("svc:tidal:rising", "rising"))
        assertEquals("best,later,soon,rising,history", ids(HomeRowsSettings.swapped(rows, best.id, -1)).replace("svc:qobuz:best-sellers", "best").replace("svc:tidal:rising", "rising"))
        // Switched off: saved off (the server forgets it); the layout made whole keeps it as the server said.
        assertFalse(HomeRowsSettings.switched(rows, rising.id, false)[3].on)
        assertEquals(ids(rows), ids(HomeRowsSettings.complete(rows, listOf("later", "history"))))
        assertEquals(JSONObject("""{"rows":[{"id":"svc:qobuz:best-sellers","on":true}]}""").toString(), HomeRowsSettings.body(listOf(best)).toString())
    }
}
