package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The Qobuz and Tidal browsers as the server answers and the page says them (item 73). */
class ServiceBrowseTest {
    @Test fun `the tabs, Tidal's own lists after New Releases`() {
        assertEquals(listOf("new-releases", "favourites", "best-sellers", "most-streamed", "press-awards", "editor-picks"), ServiceBrowse.tabs("qobuz").map { it.id })
        val tidal = ServiceBrowse.tabs("tidal")
        assertEquals(listOf("New Releases", "Favourites"), tidal.map { it.label })
        val more = ServiceBrowse.lists(tidal, JSONObject("""{"lists":[{"id":"top","label":"Top 20"},{"id":"","label":"x"},{"id":"rising","label":"Rising"}]}"""))
        assertEquals("Favourites kept after New Releases (item 658)", listOf("new-releases", "favourites", "top", "rising"), more.map { it.id })
        assertEquals("featured", more[2].kind)
        assertEquals("again: the lists said twice, never doubled", more.map { it.id }, ServiceBrowse.lists(more, JSONObject("""{"lists":[{"id":"top","label":"Top 20"},{"id":"rising","label":"Rising"}]}""")).map { it.id })
        assertEquals("none said, the tabs as they were", tidal, ServiceBrowse.lists(tidal, JSONObject("{}")))
        // Spotify's (item 498): new from the artists you follow, three months of it, and your albums.
        val spotify = ServiceBrowse.tabs("spotify")
        assertEquals(listOf("New from artists you follow", "Your albums"), spotify.map { it.label })
        assertEquals("/api/spotify/new-releases?days=90", ServiceBrowse.tabPath("spotify", spotify[0]))
        assertEquals("/api/spotify/featured?type=your-albums", ServiceBrowse.tabPath("spotify", spotify[1]))
        assertEquals("Spotify", ServiceBrowse.name("spotify"))
        // Home's icon opens the browser on the favourites; Spotify's, which has no such tab, on Your albums (item 688).
        assertEquals("favourites", ServiceBrowse.homeTab("qobuz"))
        assertEquals("favourites", ServiceBrowse.homeTab("tidal"))
        assertEquals("your-albums", ServiceBrowse.homeTab("spotify"))
        assertTrue(spotify.any { it.id == ServiceBrowse.homeTab("spotify") })
        assertEquals("Sign in to Spotify in Settings → Services to browse Spotify.", ServiceBrowse.failure("spotify", "not connected"))
        // Still being gathered (item 499): said, not "none".
        val gathering = ServicePage.parse("spotify", JSONObject("""{"albums":[],"days":90,"building":true}"""))
        assertEquals("Gathering new albums from the artists you follow… Look again in a minute.", ServiceBrowse.tabStatus(spotify[0], gathering))
        assertEquals("No new releases found in the last 90 days.", ServiceBrowse.tabStatus(spotify[0], ServicePage.parse("spotify", JSONObject("""{"albums":[],"days":90}"""))))
    }

    @Test fun `a page of albums, its artists and its head, and the status line`() {
        val p = ServicePage.parse("qobuz", JSONObject("""{"albums":[{"id":"1001","title":"Q Album","version":"Deluxe","artist":"Q Artist","image":"http://x/1.jpg","favourited":true},
            {"id":"1002","title":"Q Second","artist":"Q Artist","image":null}],"artists":[{"id":"1","name":"Q Artist","image":null}],"total":7,"has_more":true,"limit":2}"""))
        assertEquals("Deluxe", p.albums[0].version)
        assertTrue(p.albums[0].favourited)
        assertNull(p.albums[1].image)
        assertEquals("1", p.artists[0].id)
        assertTrue(p.hasMore); assertEquals(2, p.limit)
        assertEquals("7 albums for “Q”", ServiceBrowse.searchStatus("Q", p))
        assertEquals("7 albums", ServiceBrowse.artistStatus(p))
        val empty = ServicePage.parse("qobuz", JSONObject("""{"albums":[],"artists":[{"id":"1","name":"A"}],"days":30}"""))
        assertFalse(empty.hasMore); assertEquals(ServiceBrowse.PAGE_SIZE, empty.limit)
        assertEquals("No album matches for “Q” — artists below", ServiceBrowse.searchStatus("Q", empty))
        assertEquals("No results for “Q”", ServiceBrowse.searchStatus("Q", ServicePage.parse("qobuz", JSONObject("{}"))))
        val nr = ServiceBrowse.tabs("qobuz")[0]; val bs = ServiceBrowse.tabs("qobuz")[2]
        assertEquals("2 favourite albums, newest first", ServiceBrowse.tabStatus(ServiceBrowse.FAVOURITES, p))
        assertEquals("No favourite albums yet.", ServiceBrowse.tabStatus(ServiceBrowse.FAVOURITES, empty))
        assertEquals("2 releases in the last 30 days", ServiceBrowse.tabStatus(nr, p))
        assertEquals("No new releases found in the last 30 days.", ServiceBrowse.tabStatus(nr, empty))
        assertEquals("2 albums", ServiceBrowse.tabStatus(bs, p))
        assertEquals("No albums found.", ServiceBrowse.tabStatus(bs, empty))
        val head = ServicePage.parse("tidal", JSONObject("""{"albums":[],"artist":{"name":"Artist A","image":"http://x/a.jpg"},"biography":"Born…"}"""))
        assertEquals("Artist A", head.artistName); assertEquals("http://x/a.jpg", head.artistImage); assertEquals("Born…", head.biography)
        assertEquals("tidal", head.albums.firstOrNull()?.service ?: "tidal")
    }

    @Test fun `the paths, the failures, the toasts and the route`() {
        assertEquals("/api/qobuz/new-releases?days=30", ServiceBrowse.tabPath("qobuz", ServiceBrowse.tabs("qobuz")[0]))
        assertEquals("/api/tidal/featured?type=top%20twenty", ServiceBrowse.tabPath("tidal", ServiceTab("top twenty", "Top", "featured")))
        assertEquals("/api/tidal/favourites", ServiceBrowse.tabPath("tidal", ServiceBrowse.FAVOURITES))
        assertEquals("a Favourites section added to Home reads them too", "/api/qobuz/favourites", HomeServices.path(HomeSection("qobuz", "favourites", "Favourites")))
        assertEquals("/api/qobuz/search?q=Q%20Artist&offset=50", ServiceBrowse.searchPath("qobuz", "Q Artist", 50))
        assertEquals("/api/tidal/artist-albums?artist_id=7&offset=0", ServiceBrowse.artistPath("tidal", "7", 0))
        assertEquals("Connect your Qobuz account in Settings to browse Qobuz.", ServiceBrowse.failure("qobuz", "Qobuz not connected"))
        assertEquals("Sign in to Tidal in Settings → Services to browse Tidal.", ServiceBrowse.failure("tidal", "not connected"))
        assertEquals("Couldn't load: HTTP 500", ServiceBrowse.failure("qobuz", "HTTP 500"))
        assertEquals("Loading new releases…", ServiceBrowse.loading(ServiceBrowse.tabs("qobuz")[0]))
        assertEquals("Added to Tidal favourites", ServiceBrowse.favourited("tidal", true))
        assertEquals("Removed from Qobuz favourites", ServiceBrowse.favourited("qobuz", false))
        assertEquals("service/qobuz?artistId=1&name=Q%20Artist&q=&tab=&zone=z", ShellRoute.serviceBrowser("qobuz", "z", "1", "Q Artist"))
        assertEquals("service/qobuz?artistId=&name=&q=Artist%20A&tab=&zone=z", ShellRoute.serviceBrowser("qobuz", "z", q = "Artist A"))
        assertEquals("service/tidal?artistId=&name=&q=&tab=favourites&zone=z", ShellRoute.serviceBrowser("tidal", "z", tab = "favourites"))
        assertEquals("service/{service}?artistId={artistId}&name={name}&q={q}&tab={tab}&zone={zone}", ShellRoute.SERVICE_BROWSER)
    }
}
