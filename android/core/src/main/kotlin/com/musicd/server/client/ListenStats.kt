package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/*
 * The stats page (item 681), as the native screen reads it and says it: GET /api/stats?period=year|all (StatsRoutes.cs,
 * ListenStats.cs), from Listening History: this year's or all of it.
 */

/**
 * One of the most listened albums: [offset] its album in the library (none for one no longer in it), its [minutes], and its
 * [plays]: the times it was heard end to end (item 682; a server from before it, the sittings it was heard in), and the
 * days between its plays on average ([gapDays], none with one play; item 683).
 */
data class StatAlbum(val offset: Long?, val title: String, val artist: String, val imageKey: String?, val minutes: Long, val plays: Int,
                     val gapDays: Double? = null) {
    /** Its second line: the artist, then how long and how often (“Artist · 3 h 20 min · 12 plays”). */
    val sub: String get() = listOf(artist, ListenStats.duration(minutes), ListenStats.plays(plays)).filter { it.isNotEmpty() }.joinToString(" · ")
}

/** A parent genre's share of the minutes ([key] the Genres screen's family, or "other"), a whole [percent]. */
data class StatGenre(val key: String, val title: String, val minutes: Long, val percent: Int)

/** The stats of a [period] ("year" or "all"): [since] when they start (ms), none with nothing heard. */
data class Stats(val period: String, val year: Int, val since: Long?, val minutes: Long, val albums: Int, val albumsThrough: Int, val genres: Int,
                 val topAlbums: List<StatAlbum>, val genreShares: List<StatGenre>) {
    /** Whether anything was heard in the period. */
    val empty: Boolean get() = since == null

    companion object {
        fun parse(j: JSONObject): Stats {
            val top = j.optJSONArray("top_albums") ?: JSONArray()
            val shares = j.optJSONArray("genre_shares") ?: JSONArray()
            return Stats(j.optString("period", ListenStats.YEAR), j.optInt("year"), long(j, "since"), j.optLong("minutes"), j.optInt("albums"), j.optInt("albums_through"),
                j.optInt("genres"),
                (0 until top.length()).mapNotNull { top.optJSONObject(it) }.map { a ->
                    StatAlbum(long(a, "offset"), text(a, "title"), text(a, "artist"), text(a, "image_key").ifEmpty { null }, a.optLong("minutes"),
                        if (a.has("plays")) a.optInt("plays") else a.optInt("sittings"), double(a, "gap_days"))
                },
                (0 until shares.length()).mapNotNull { shares.optJSONObject(it) }.map { g -> StatGenre(text(g, "key"), text(g, "title"), g.optLong("minutes"), g.optInt("percent")) })
        }

        internal fun long(j: JSONObject, name: String): Long? = if (j.has(name) && !j.isNull(name)) j.optLong(name) else null
        internal fun double(j: JSONObject, name: String): Double? = if (j.has(name) && !j.isNull(name)) j.optDouble(name) else null
        internal fun text(j: JSONObject, name: String) = if (j.isNull(name)) "" else j.optString(name)
    }
}

/** What the stats screen offers and says. */
object ListenStats {
    const val YEAR = "year"
    const val ALL = "all"

    /** The two periods, this year first (the screen opens on it). */
    val PERIODS = listOf(Choice(YEAR, "This year"), Choice(ALL, "All time"))

    /** The stats of [period]. */
    fun path(period: String): String = "/api/stats?period=" + (if (period == ALL) ALL else YEAR)

    /** Minutes as the figures say them: “0”, “45”, “12,480” (the unit under the figure). */
    fun figure(n: Long, locale: Locale = Locale.getDefault()): String = String.format(locale, "%,d", n)

    /** How long, in hours and minutes: “45 min”, “3 h 20 min”, “2 h”. */
    fun duration(minutes: Long): String {
        if (minutes < 60) return "$minutes min"
        val h = minutes / 60
        val m = minutes % 60
        return if (m == 0L) "$h h" else "$h h $m min"
    }

    /** How many plays: “1 play”, “12 plays”. */
    fun plays(n: Int): String = if (n == 1) "1 play" else "$n plays"

    /** What heads the numbers: since when they count (“Since 1 January 2026”, “Since 3 May 2025”), or that nothing has been heard yet. */
    fun since(s: Stats, zone: ZoneId, locale: Locale): String {
        val at = s.since ?: return if (s.period == ALL) "Nothing heard yet" else "Nothing heard yet this year"
        return "Since " + DateTimeFormatter.ofPattern("d MMMM yyyy", locale).format(Instant.ofEpochMilli(at).atZone(zone))
    }

    /** What's said where the numbers would be when they can't be read. */
    fun failed(why: String): String = "Couldn't load the stats: $why"
}
