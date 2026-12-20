package com.musicd.server.client

import org.json.JSONArray

/**
 * A streamed album's track its service doesn't stream here (bug list item 669): Qobuz's own app lists it greyed,
 * "Unavailable", and so does the album's page, in its place ([at]: how many of the playable tracks come before it).
 */
data class UnavailableTrack(val title: String, val artist: String, val trackNo: Int?, val disc: Long, val duration: Double, val at: Int) {
    /** Its length as the page writes a track's ("3:41"); none where the service gave none. */
    val lengthText: String get() = if (duration <= 0) "" else { val s = Math.round(duration); "${s / 60}:${(s % 60).toString().padStart(2, '0')}" }
}

/** An album's page and its unavailable tracks (item 669). */
object Unavailable {
    /** /api/album's `unavailable`, in its order. */
    fun parse(a: JSONArray?): List<UnavailableTrack> = (0 until (a?.length() ?: 0)).mapNotNull { a?.optJSONObject(it) }.map {
        UnavailableTrack(it.optString("title"), it.optString("artist"), if (it.isNull("track_no")) null else it.optInt("track_no"),
            it.optLong("disc_no", 1), it.optDouble("duration", 0.0), it.optInt("at", 0))
    }

    /** None of the album plays: Play and Queue are off, and the page says why. */
    fun none(a: Album): Boolean = a.tracks.isEmpty() && a.unavailable.isNotEmpty()

    /** What the page says over the tracks where some or all of them don't play; null where they all do. */
    fun note(a: Album): String? {
        if (a.unavailable.isEmpty()) return null
        val who = a.album.serviceName ?: "The service"
        return if (none(a)) "$who doesn't stream this album here" else "$who doesn't stream ${a.unavailable.size} of this album's tracks here"
    }

    /** A row of the list: a playable track (its index in the album's tracks) or an unavailable one. */
    sealed interface Row
    data class Plays(val index: Int) : Row
    data class Gone(val track: UnavailableTrack) : Row

    /** The album's tracks, playable and not, in its order: each unavailable one before the playable track it goes before. */
    fun rows(a: Album, playable: List<Int> = a.tracks.indices.toList()): List<Row> {
        val gone = a.unavailable.sortedBy { it.at }
        val out = ArrayList<Row>(playable.size + gone.size)
        var g = 0
        for ((n, i) in playable.withIndex()) {
            while (g < gone.size && gone[g].at <= n) out += Gone(gone[g++])
            out += Plays(i)
        }
        while (g < gone.size) out += Gone(gone[g++])
        return out
    }
}
