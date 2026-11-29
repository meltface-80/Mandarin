package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/*
 * Listening History (item 552), as the native screen reads it and says it: the page's listen-history.js word for word.
 * GET /api/history, POST /api/history/remove, /api/settings/history (HistoryRoutes.cs).
 */

/**
 * One entry of the history: an album's tracks heard one after another ([kind] "album", [tracks] of them), or a track
 * alone ("track", its place on its album [trackIndex] where the library still has it); [ids] the plays it stands for
 * (what Remove takes off), [at] when it was last heard; [offset] the album in the library, null when it is gone.
 */
data class HistoryEntry(val ids: List<Long>, val kind: String, val at: Long, val from: Long, val tracks: Int, val title: String, val artist: String,
                        val album: String, val offset: Long?, val trackIndex: Int?, val imageKey: String?, val zone: String) {
    val isAlbum: Boolean get() = kind == "album"

    /** The second line: an album's artist and how many of its tracks; a track's artist and album (the page's historySub). */
    val sub: String get() = (if (isAlbum) listOf(artist, "$tracks tracks") else listOf(artist, album)).filter { it.isNotEmpty() }.joinToString(" · ")

    /** Whether it can be played again: its album still in the library, and a track's place on it known. */
    val playable: Boolean get() = offset != null && (isAlbum || trackIndex != null)

    /**
     * Played again in [zoneId], as the page's historyClick asks: the album from its start, or the track alone. The path
     * and the body; null when it can't be ([playable]).
     */
    fun replay(zoneId: String): Pair<String, JSONObject>? {
        val at = offset ?: return null
        if (isAlbum) return "/api/play" to JSONObject().put("offset", at).put("title", title).put("zone_or_output_id", zoneId).put("kind", "play_now")
        val track = trackIndex ?: return null
        return "/api/play-track" to JSONObject().put("offset", at).put("track", track).put("title", title).put("zone_or_output_id", zoneId)
            .put("kind", "play_now").put("only", true)
    }

    companion object {
        fun parse(j: JSONObject): HistoryEntry {
            val ids = j.optJSONArray("ids") ?: JSONArray()
            return HistoryEntry((0 until ids.length()).map { ids.optLong(it) }, j.optString("kind", "track"), j.optLong("at"), j.optLong("from"),
                j.optInt("tracks", 1), j.optString("title"), text(j, "artist"), text(j, "album"),
                if (j.has("offset") && !j.isNull("offset")) j.optLong("offset") else null,
                if (j.has("track_index") && !j.isNull("track_index")) j.optInt("track_index") else null,
                text(j, "image_key").ifEmpty { null }, text(j, "zone"))
        }

        private fun text(j: JSONObject, name: String) = if (j.isNull(name)) "" else j.optString(name)
    }
}

/** The history as the server answered: its entries, searched and sorted, and how much of a track is heard before it counts ([share], percent). */
data class HistoryPage(val entries: List<HistoryEntry>, val share: Int) {
    companion object {
        fun parse(j: JSONObject): HistoryPage {
            val a = j.optJSONArray("entries") ?: JSONArray()
            return HistoryPage((0 until a.length()).mapNotNull { a.optJSONObject(it)?.let(HistoryEntry::parse) }, j.optInt("share", 0).takeIf { it > 0 } ?: ListenHistory.SHARE)
        }
    }
}

/** What the History screen offers and says, as the page's. */
object ListenHistory {
    const val SETTINGS = "/api/settings/history"
    /** How much of a track is heard before it counts, unless set. */
    const val SHARE = 90

    /** The sort's choices (the page's select), newest first the first. */
    val SORTS = listOf(Choice("newest", "Newest first"), Choice("oldest", "Oldest first"), Choice("artist", "Artist"), Choice("title", "Title"))

    /** How much of a track is heard before it counts: the choices, in percent. */
    val SHARES = listOf(50, 60, 70, 75, 80, 85, 90, 95, 100).map { Choice(it.toString(), "$it%") }

    /** The history searched by [q] (title, artist, album) and sorted by [sort]. */
    fun path(q: String, sort: String): String = "/api/history?q=" + enc(q) + "&sort=" + enc(sort)

    /** The words where the list is: nothing yet (with the share that counts), or nothing matching what was searched. */
    fun empty(q: String, share: Int): String = if (q.isNotEmpty()) "Nothing heard matches that."
        else "Nothing yet. A track is in your history once you’ve heard $share% of it; an album heard through is one entry."

    /** The list couldn't be read: said where it would be. */
    fun failed(message: String): String = "Couldn’t load: $message"

    /** The share kept, as the page says it. */
    fun shareSaid(share: Int): String = "A track counts once $share% of it has played"

    /**
     * When an entry was heard, as a person says it (the page's historyWhen): the time today, "Yesterday" and the time,
     * else the day (its year too when it isn't this year's) and the time; [now] in [zone]. The patterns are the
     * phone's own ([time]: its hours and minutes, two figures each; [day], [dayYear]).
     */
    fun whenText(at: Long, now: Long, zone: ZoneId, locale: Locale = Locale.UK, time: String = "HH:mm", day: String = "d MMM", dayYear: String = "d MMM yyyy"): String {
        val heard = Instant.ofEpochMilli(at).atZone(zone)
        val today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
        val midnight = today.atStartOfDay(zone).toInstant().toEpochMilli()
        val clock = DateTimeFormatter.ofPattern(time, locale).format(heard)
        if (at >= midnight) return clock
        if (at >= midnight - 86_400_000L) return "Yesterday $clock"
        val d: LocalDate = heard.toLocalDate()
        return DateTimeFormatter.ofPattern(if (d.year == today.year) day else dayYear, locale).format(heard) + " " + clock
    }

    private fun enc(s: String) = java.net.URLEncoder.encode(s, "UTF-8").replace("+", "%20")
}

/** Entries taken off the history (their [ids]): how many plays went. */
fun ServerClient.removeHistory(ids: List<Long>): Int = post("/api/history/remove", JSONObject().put("ids", JSONArray(ids))).optInt("removed", 0)

/** How much of a track is heard before it counts, set ([share], percent): the server's answer, kept. */
fun ServerClient.saveHistoryShare(share: Int): Int = post(ListenHistory.SETTINGS, JSONObject().put("share", share)).optInt("share", share)

/** [e] played again in [zoneId] ([HistoryEntry.replay]): the server's answer; null when it can't be. */
fun ServerClient.playAgain(e: HistoryEntry, zoneId: String): JSONObject? = e.replay(zoneId)?.let { (path, body) -> post(path, body) }
