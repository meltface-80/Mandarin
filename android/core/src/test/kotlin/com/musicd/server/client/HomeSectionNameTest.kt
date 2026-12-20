package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Test

/** A Qobuz or Tidal section on Home (item 666): its icon and its wall named with the service before the pill's name. */
class HomeSectionNameTest {
    @Test fun `the service before the section's name, unless the name says it`() {
        assertEquals("Qobuz Favourites", HomeServices.iconName(HomeSection("qobuz", "favorites", "Favourites")))
        assertEquals("Tidal New Releases", HomeServices.iconName(HomeSection("tidal", "new", "New Releases")))
        assertEquals("Qobuz Playlists picks", HomeServices.iconName(HomeSection("qobuz", "picks", "Qobuz Playlists picks")))
    }
}
