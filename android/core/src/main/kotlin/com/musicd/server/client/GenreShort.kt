package com.musicd.server.client

/**
 * A long genre's short name for the album page's facts line (bug list item 577): the line ends with the main genre
 * (item 566), and "Alternative & Indie" was cut there as "Alternative &…"; it reads "Alt. & Indie". Only the facts line:
 * the share card and About's chips keep the full name. The page's genre-short.js holds the same table
 * (test/genre-short.test.js holds the two).
 */
object GenreShort {
    /** The full name to the short one. */
    val TABLE: Map<String, String> = mapOf(
        "Alternative & Indie" to "Alt. & Indie",
    )

    /** [genre]'s short name for the facts line, or the genre as it is (trimmed). */
    fun of(genre: String): String = genre.trim().let { TABLE[it] ?: it }
}
