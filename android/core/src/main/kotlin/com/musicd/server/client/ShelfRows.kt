package com.musicd.server.client

import kotlin.math.roundToInt

/**
 * The Shelf as rows on a phone or a tablet held upright (item 569, as Mallard's items 250, 252 and 256): where the rows
 * are, the genre each row shows, and where the list stands while the shelf moves under it (a spin). The page's
 * public/shelf-rows.js is the same, run by test/shelf-rows-rule.test.js on ShelfRowsTest's tables.
 */
object ShelfRows {
    /** Narrower than this (dp, CSS px) is a phone's width. */
    const val PHONE = 600

    /** A normal phone held upright: narrower than [PHONE] and at least half again as tall as wide. A phone on its side, an
     *  opened Fold (near square) and a flip phone's small outer screen keep the shelf. */
    fun on(widthDp: Int, heightDp: Int): Boolean = widthDp in 1 until PHONE && heightDp * 2 >= widthDp * 3

    /** Rows: a phone upright as [on], or a tablet upright, [PHONE] wide or more and a quarter again as tall as wide. An
     *  opened Fold (nearly square), anything on its side and a desktop keep the shelf. */
    fun page(widthDp: Int, heightDp: Int): Boolean = on(widthDp, heightDp) || (widthDp >= PHONE && heightDp * 4 >= widthDp * 5)

    /** The album in front of a shelf of [n] at place [p] (its list index): the one a spin lands on, marked in the rows. */
    fun front(p: Float, n: Int): Int = if (n <= 0) 0 else ShelfMotion.mod(p.roundToInt(), n)

    /** The first row to show so that row [front] is in the middle of [shown] rows, within a list of [n]. */
    fun topFor(front: Int, n: Int, shown: Int): Int = (front - shown / 2).coerceAtMost(n - shown).coerceAtLeast(0)

    /** The genre a row shows: the album's commonest (the first of the library's genres it carries), or "". */
    fun genre(lib: ShelfLibrary?, a: ShelfCase): String = a.genres.minOrNull()?.takeIf { it >= 0 }?.let { lib?.genres?.getOrNull(it)?.name }.orEmpty()
}
