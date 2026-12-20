package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test
import java.util.Locale

/** An album page's dates (item 664): the original's under the cover whichever version is shown, this version's own year after its name. */
class AlbumDatesTest {
    private fun page(album: String) = Album.parse(JSONObject("""{"album":$album,"tracks":[]}"""))
    private val extras = AlbumExtras.parse(JSONObject("""{"release_date":"2025-03-20","year":"2025"}"""))

    @Test fun `under the cover the original release, not the version's or the write-ups' date`() {
        val reissue = page("""{"offset":2,"title":"Kind of Blue","subtitle":"Miles Davis","base_title":"Kind of Blue","original_date":"1959-08-17","version_year":2025}""")
        assertEquals("17 August 1959", albumDate(extras, reissue, Locale.UK))
        assertEquals("the year alone where no day is known", "1959", albumDate(extras, page("""{"offset":3,"title":"Kind of Blue","subtitle":"Miles Davis","original_date":"1959"}"""), Locale.UK))
        assertEquals("a server that doesn't say: the write-ups' date", "20 March 2025", albumDate(extras, page("""{"offset":4,"title":"X","subtitle":"Y"}"""), Locale.UK))
    }

    @Test fun `after the name this version's own year in brackets, unless the name says it`() {
        assertEquals("Kind of Blue (2025)", albumTitle(page("""{"offset":2,"title":"Kind of Blue (Mono)","subtitle":"Miles Davis","base_title":"Kind of Blue","version_year":2025}""")))
        assertEquals("Kind of Blue", albumTitle(page("""{"offset":1,"title":"Kind of Blue","subtitle":"Miles Davis","original_date":"1959-08-17"}""")))
        assertEquals("Abbey Road (2019 Remaster)", albumTitle(page("""{"offset":5,"title":"Abbey Road (2019 Remaster)","subtitle":"The Beatles","version_year":2019}""")))
    }
}
