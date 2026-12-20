package com.musicd.server.client

/**
 * The app on a phone, a tablet and a foldable (item 221, the owner): Android's own line between a phone and a tablet, a
 * screen whose shorter side is 600 dp or more ([TABLET_DP]). Below it, a phone (a foldable folded among them) is held
 * upright whatever its rotation setting; at or above it, a tablet, and a foldable opened, turns freely and is laid out as
 * a tablet. AlbumWords.sideways draws the album's three columns by the same line.
 */
object ScreenSize {
    const val TABLET_DP = 600

    /** Held upright, whatever the device's rotation setting: a screen whose shorter side ([smallestWidthDp]) is under a tablet's. */
    fun portraitOnly(smallestWidthDp: Int): Boolean = smallestWidthDp < TABLET_DP
}
