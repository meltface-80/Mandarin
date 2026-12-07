package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Test

/** A long genre's short name on the album page's facts line (item 577), as the page's genre-short.js says it. */
class GenreShortTest {
    @Test fun `the facts line says a long genre by its short name, any other as it is`() {
        assertEquals("Alt. & Indie", GenreShort.of("Alternative & Indie"))
        assertEquals("trimmed first", "Alt. & Indie", GenreShort.of(" Alternative & Indie "))
        assertEquals("Rock", GenreShort.of("Rock"))
        assertEquals("only the names the table has", "Alternative Rock", GenreShort.of("Alternative Rock"))
    }
}
