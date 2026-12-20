package com.musicd.server.client

/**
 * Home as a grid of icons (item 657): each of the owner's rows one icon, its grid's first four albums 2 × 2 (the genres a
 * symbol of their own), in Settings → Home Screen's order read left to right; tapped, the icon opens its grid.
 */
object HomeIcons {
    /** How many pictures an icon shows. */
    const val COVERS = 4

    /** Icons to a row: a phone (held upright, ScreenSize) two, a tablet upright three, a tablet on its side five. */
    fun columns(smallestWidthDp: Int, landscape: Boolean): Int = when {
        ScreenSize.portraitOnly(smallestWidthDp) -> 2
        landscape -> 5
        else -> 3
    }

    /** The pictures an icon shows, 2 × 2: the first four of its grid's that have one, in its grid's order. */
    fun covers(keys: List<String?>): List<String> = keys.filterNotNull().filter { it.isNotEmpty() }.take(COVERS)

    /** The icons laid out [cols] to a row, the first at the top left, in the order they come. */
    fun <T> rows(icons: List<T>, cols: Int): List<List<T>> = icons.chunked(cols.coerceAtLeast(1))
}
