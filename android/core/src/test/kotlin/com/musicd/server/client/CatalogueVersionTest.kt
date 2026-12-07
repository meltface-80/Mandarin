package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** An album's versions on Qobuz and Tidal as the app reads and words them (item 555; the page's album-catalogue-versions.js). */
class CatalogueVersionTest {
    @Test fun `a service's versions read and worded as the page's`() {
        val list = CatalogueVersion.list(JSONObject("""{"versions":[
            {"service":"qobuz","from":"Qobuz","id":"3001","title":"Stars Of CCTV (Deluxe Edition)","version":"Deluxe Edition","artist":"Hard-Fi","year":"2005",
             "tracks":27,"seconds":6572,"quality":"24/96","hires":true,"image":"https://img/x.jpg","favourite":false},
            {"service":"tidal","from":"Tidal","id":"77","title":"Stars Of CCTV","version":"","artist":"Hard-Fi","year":"2005","tracks":13,"seconds":3165,
             "quality":"16/44.1","image":null,"favourite":true}]}"""))
        val (q, t) = list
        assertEquals("Deluxe Edition", q.name)
        assertEquals("Qobuz · 24-bit / 96 kHz", q.format)
        assertEquals("27 tracks · 1:49:32 · 2005", q.facts)
        assertFalse(q.favourite)
        assertEquals("Stars Of CCTV", t.name)
        assertEquals("Tidal · 16-bit / 44.1 kHz", t.format)
        assertEquals(null, t.image)
        assertTrue(t.favourite)
        assertEquals("Add to Qobuz favourites", CatalogueVersion.addWords("Qobuz"))
        assertEquals("Remove from Tidal favourites", CatalogueVersion.removeWords("Tidal"))
        assertEquals(listOf("Your files", "Your files", "Qobuz", "Tidal"), listOf(null, "local", "qobuz", "tidal").map(CatalogueVersion::sourceName))
        assertEquals(emptyList<CatalogueVersion>(), CatalogueVersion.list(JSONObject("{}")))
    }
}
