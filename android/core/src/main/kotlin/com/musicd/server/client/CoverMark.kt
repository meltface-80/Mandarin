package com.musicd.server.client

/*
 * THE STREAMING SERVICE'S MARK ON A COVER OF ANY SIZE (bug list item 565, the owner: "service logos everywhere like
 * Mallard"; Mallard's items 202, 206 and 209): Qobuz's Q or TIDAL's diamonds at the cover's top right, in PROPORTION to
 * the cover's side, wherever a Qobuz or Tidal album's cover shows; a file of the library wears none.
 *   A tile's: a 22 chip 6 in from a 120 cover's corner, a 13 glyph, 6 round (the album tiles' own, the mini player's,
 *   the Shelf bar's).
 *   A page's: a 28 chip 8 in from a 275 sleeve's corner, a 16 glyph, 8 round (an album page's sleeve, Now playing's
 *   cover, the share card's 464 cover).
 * The page's public/cover-mark.css and cover-mark.js hold the same numbers (test/cover-mark-numbers.test.js reads both).
 */
object CoverMark {
    const val CHIP = 22f / 120
    const val INSET = 6f / 120
    const val GLYPH = 13f / 120
    const val ROUND = 6f / 120
    const val PAGE_CHIP = 28f / 275
    const val PAGE_INSET = 8f / 275
    const val PAGE_GLYPH = 16f / 275
    const val PAGE_ROUND = 8f / 275

    /** The mark on a cover of [side], in the same unit: the chip's side, its inset from the top right, the glyph's side, its corners. */
    data class Sizes(val chip: Float, val inset: Float, val glyph: Float, val round: Float) {
        /** The chip's left edge on a cover whose left edge is at [x]: the cover's right less the inset and the chip. */
        fun left(x: Float, side: Float): Float = x + side - inset - chip
    }

    /** The mark's sizes on a cover of [side]; a page's ([page]: an album page, Now playing, the share card) or a tile's. */
    fun sizes(side: Float, page: Boolean): Sizes =
        if (page) Sizes(side * PAGE_CHIP, side * PAGE_INSET, side * PAGE_GLYPH, side * PAGE_ROUND)
        else Sizes(side * CHIP, side * INSET, side * GLYPH, side * ROUND)

    /** The mark [source] wears: Qobuz's, TIDAL's or Spotify's; a file of the library (or anything else) none. */
    fun of(source: String?): String? = source?.takeIf { it == "qobuz" || it == "tidal" || it == "spotify" }
}
