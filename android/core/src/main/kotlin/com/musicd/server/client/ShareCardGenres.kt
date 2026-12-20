package com.musicd.server.client

import org.json.JSONObject

/**
 * The album's genres on the share card (bug list item 566, as Mallard's items 199 and 212; the page's
 * sharecard-genres.js, the same numbers and rules): while Settings → Setup → UI Settings → Genres on the share card is on
 * (the server's switch, which /api/album/extras says as card.genres), the main genre first and up to three more, each
 * on a translucent chip, under the artist in the words' block beside the cover, from the words' left edge; a chip that
 * doesn't fit its row starts the next, two rows at most, none reaching into the duck tile's column ([GAP_DUCK] short of
 * it). A main genre too wide alone is cut with "…".
 */
object CardGenres {
    const val MAX = 4
    const val SIZE = 30
    const val WEIGHT = 600
    const val GAP = 24        // the artist to the chips
    const val ROWS = 2
    const val CHIP_H = 50
    const val PAD = 18        // the words to the chip's ends
    const val CHIP_GAP = 14   // between chips, and between rows
    const val RADIUS = 10
    const val GAP_DUCK = 24   // the chips' right edge to the duck tile's column
    const val FILL = 0x24FFFFFF            // rgba(255,255,255,.14)
    const val INK = 0xFFEEF1F4.toInt()

    /** A chip: its words, its left edge, its top below the chips' top (a row [CHIP_H] + [CHIP_GAP] down) and its width. */
    data class Chip(val text: String, val x: Int, val y: Int, val w: Int)

    /** The chips, and what they add under the artist (0 with none). */
    data class Chips(val chips: List<Chip>, val h: Int)

    val NONE = Chips(emptyList(), 0)

    /** The chips for [genres] (each once, trimmed, four at most) from [left], none past [duckLeft] less [GAP_DUCK]; [measure] a width at a weight and a size. */
    fun measure(measure: (String, Int, Int) -> Float, genres: List<String>, left: Int, duckLeft: Int): Chips {
        val list = genres.map { it.trim() }.filter { it.isNotEmpty() }.distinct().take(MAX)
        val width = duckLeft - GAP_DUCK - left
        val w = { t: String -> Math.ceil(measure(t, WEIGHT, SIZE).toDouble()).toInt() + PAD * 2 }
        val chips = mutableListOf<Chip>()
        var x = left
        var row = 0
        for (g in list) {
            var t = g
            if (w(t) > width) {
                if (chips.isNotEmpty()) break
                while (t.isNotEmpty() && w("$t…") > width) t = t.dropLast(1)
                t = t.trimEnd() + "…"
            }
            if (x > left && x + w(t) > left + width) { row++; x = left }
            if (row >= ROWS) break
            chips.add(Chip(t, x, row * (CHIP_H + CHIP_GAP), w(t)))
            x += w(t) + CHIP_GAP
        }
        return if (chips.isEmpty()) NONE else Chips(chips, GAP + chips.last().y + CHIP_H)
    }

    /** The genres the card carries, from its extras answer: the album's, four at most, only while card.genres is true. */
    fun parse(j: JSONObject): List<String> {
        if (!on(j)) return emptyList()
        val list = j.optJSONArray("genres") ?: return emptyList()
        return pick((0 until list.length()).mapNotNull { list.opt(it)?.takeIf { v -> v != JSONObject.NULL }?.toString() })
    }

    /** Whether UI Settings' switch has the genres on the card: the answer's `card.genres` (none said: off). */
    fun on(j: JSONObject): Boolean = j.optJSONObject("card")?.optBoolean("genres", false) == true

    /** The genres the card carries of [genres]: none empty, [MAX] at most, the main first. */
    fun pick(genres: List<String>): List<String> = genres.filter { it.isNotEmpty() }.take(MAX)
}
