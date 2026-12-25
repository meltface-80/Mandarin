package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Test

/** Home as a grid of icons (item 657). */
class HomeIconsTest {
    @Test fun `two to a row on a phone, three on a tablet upright, five on its side`() {
        assertEquals(2, HomeIcons.columns(411, landscape = false))
        assertEquals(2, HomeIcons.columns(411, landscape = true))   // a phone is held upright (ScreenSize); never five
        assertEquals(3, HomeIcons.columns(800, landscape = false))
        assertEquals(5, HomeIcons.columns(800, landscape = true))
        assertEquals(3, HomeIcons.columns(ScreenSize.TABLET_DP, landscape = false))
    }

    @Test fun `an icon's pictures are the first four of its grid that have one, in its order`() {
        assertEquals(listOf("a", "c", "d", "e"), HomeIcons.covers(listOf("a", null, "c", "", "d", "e", "f")))
        assertEquals(listOf("a"), HomeIcons.covers(listOf("a")))
        assertEquals(emptyList<String>(), HomeIcons.covers(emptyList()))
    }

    @Test fun `Settings' order top to bottom read left to right, row by row`() {
        val order = listOf("library", "artists", "genres", "later", "random")
        assertEquals(listOf(listOf("library", "artists"), listOf("genres", "later"), listOf("random")), HomeIcons.rows(order, 2))
        assertEquals(listOf(listOf("library", "artists", "genres"), listOf("later", "random")), HomeIcons.rows(order, 3))
        assertEquals(listOf(order), HomeIcons.rows(order, 5))
    }

    @Test fun `Artists and Genres are rows of the layout, named for their icons, and the Artists icon asks for four`() {
        assertEquals("Artists", HomeRowsSettings.TITLES["artists"])
        assertEquals("Genres", HomeRowsSettings.TITLES["genres"])
        assertEquals(listOf("random", "library", "artists", "genres", "qobuz", "tidal", "spotify", "stats"), HomeRowsSettings.TITLES.keys.toList().takeLast(8))
        assertEquals("/api/artists?sort=albums&offset=0&limit=4", ArtistsWall.path("albums", 0, limit = HomeIcons.COVERS))
        assertEquals("/api/artists?sort=az&offset=0&limit=${ArtistsWall.PAGE}", ArtistsWall.path("az", 0))
        assertEquals("genres?zone=z%201", ShellRoute.genres("z 1"))
    }
}
