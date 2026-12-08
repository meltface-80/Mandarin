package com.musicd.server.client

import java.util.Locale

/**
 * A seek the phone's player can't make (bug list item 592): a track still being made as it plays (a Spotify track,
 * fetched as Soloist plays it) comes with no length and nothing to seek by, so the player started it again. The
 * track is asked for again from that point instead (?ss=<seconds>, as a Mandarin Bridge asks), and where it was
 * begun is carried in its address, so the position shown is the track's own. Opus away is made as it plays from its
 * start only, and stays as it is.
 */
object SeekFrom {
    private val ss = Regex("([?&])ss=([0-9.]+)(&|$)")

    /** Whether [url] is a stream of the server's that can be asked for from a point (not Opus, not the phone's own file). */
    fun applies(url: String?): Boolean =
        url != null && url.startsWith("http") && CachePlan.trackIdOf(url) != null && !Regex("[?&]q=opus(&|$)").containsMatchIn(url)

    /** Where in its track the stream at [url] begins, seconds: 0 for one from its start. */
    fun begunAt(url: String?): Double = url?.let { ss.find(it)?.groupValues?.get(2)?.toDoubleOrNull() } ?: 0.0

    /** [url] as from its start: no ?ss=. */
    fun whole(url: String): String = ss.replace(url) { m -> if (m.groupValues[3] == "&") m.groupValues[1] else "" }

    /** The track at [url] from [seconds] into it (its start for 0 or less). */
    fun address(url: String, seconds: Double): String {
        val base = whole(url)
        if (seconds <= 0) return base
        return base + (if (base.contains('?')) "&" else "?") + "ss=" + String.format(Locale.ROOT, "%.3f", seconds).trimEnd('0').trimEnd('.')
    }

    /** Where the player is in the track: where the stream at [url] began, and [playerMs] into it. */
    fun position(url: String?, playerMs: Long): Double = begunAt(url) + playerMs.coerceAtLeast(0) / 1000.0

    /** The track's length: the player's ([playerMs], unknown at 0 or less) for a stream from its start, else the track's own ([own]). */
    fun length(url: String?, playerMs: Long, own: Double): Double = if (begunAt(url) == 0.0 && playerMs > 0) playerMs / 1000.0 else own

    /** The address to cache [url] under: none for one begun part way (never kept as the track). */
    fun cachedIdOf(url: String): Long? = if (begunAt(url) > 0) null else CachePlan.trackIdOf(url)
}
