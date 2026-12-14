package com.musicd.server.client

/**
 * Playing on the phone: which of the upcoming tracks to keep on the phone
 * ahead of time, and the choices for how many.
 *
 * Like Plexamp: a number of tracks for Wi-Fi and a (smaller) one for mobile
 * data, and a limit on the space the cache takes. Tracks already cached
 * stay until the space is needed, so a track played again costs nothing.
 */
object CachePlan {
    /** Tracks cached ahead on Wi-Fi: 5 to 45 in fives, 20 unless chosen. */
    val WIFI_CHOICES = (5..45 step 5).toList()
    const val WIFI_DEFAULT = 20

    /** Tracks cached ahead on mobile data: 5, 10 or 15, 10 unless chosen. */
    val MOBILE_CHOICES = listOf(5, 10, 15)
    const val MOBILE_DEFAULT = 10

    /** The cache's size limit in GB. */
    val SIZE_CHOICES_GB = listOf(2, 4, 6, 8, 10)
    const val SIZE_DEFAULT_GB = 2

    /** [chosen] if it's one of [choices], else [default] (a stored value from another version). */
    fun pick(chosen: Int, choices: List<Int>, default: Int) = if (chosen in choices) chosen else default

    /**
     * The tracks to fetch, nearest first: the next [count] tracks in play
     * order (shuffle and repeat already applied in [upcoming], the playing
     * track not in it), leaving out those already cached and those that aren't
     * the server's (downloads, other addresses — null keys). A track that comes
     * up twice (repeat) is fetched once.
     */
    fun toFetch(upcoming: List<String?>, count: Int, cached: (String) -> Boolean): List<String> {
        val out = ArrayList<String>()
        val seen = HashSet<String>()
        for (key in upcoming.take(maxOf(0, count))) {
            if (key == null || !seen.add(key)) continue
            if (!cached(key)) out += key
        }
        return out
    }

    /** The tracks ahead wait (v0.8.17) until the player holds this much of what's playing… */
    const val AHEAD_GO_MS = 30_000L
    /** …and, once on their way, stop again when it's down to this. */
    const val AHEAD_STOP_MS = 10_000L

    /**
     * The playing track first (v0.8.17): whether the tracks ahead wait, so a
     * weak signal goes to what's playing rather than being shared with them.
     * They wait while the player is left waiting for data, and while it is
     * still fetching with less than [AHEAD_GO_MS] held ahead (less than
     * [AHEAD_STOP_MS] once they're on their way, so they don't stop and start
     * again every second). When the player is fetching nothing — all it needs
     * is held, or nothing is playing — they go.
     */
    fun aheadWaits(waitingNow: Boolean, playerWaiting: Boolean, playerFetching: Boolean, heldMs: Long): Boolean = when {
        playerWaiting -> true
        !playerFetching -> false
        waitingNow -> heldMs < AHEAD_GO_MS
        else -> heldMs < AHEAD_STOP_MS
    }

    /** The track id in a server stream address (".../stream/t12.flac?s=..."), or null. */
    fun trackIdOf(url: String): Long? =
        Regex("/stream/t(\\d+)(?:[./?]|$)").find(url)?.groupValues?.get(1)?.toLongOrNull()

    /**
     * A cached track's name: the track and its format, so the same track as
     * the original and as Opus are two entries — and whichever is on the phone
     * can be played wherever the phone is.
     */
    fun key(trackId: Long, opus: Boolean, variant: String = "") = "t$trackId:" + (if (opus) "opus" else "orig") + (if (variant.isEmpty() || opus) "" else ":$variant")

    /**
     * What a server stream address says it carries (Stage 9.3): "orig" (the
     * file as it is), "96000-24" (a conversion to that), or "" (the Sonos
     * rule, as the addresses were). Part of the cache name: the same track
     * planned two ways is two entries.
     */
    fun variantOf(url: String): String =
        Regex("/stream/t\\d+\\.(orig|\\d+-\\d+)\\.").find(url)?.groupValues?.get(1) ?: ""

    /**
     * Whether a track keeps the form it is held to (the file itself or Opus) when the tracks ahead are looked at again
     * (item 627). What plays ([playing]) and the next once the player has begun reading it ([begun]) keep theirs: the rest
     * of a track must be the same file as its start. A track ahead keeps its form only while it is the one a track starting
     * now takes ([heldOpus] == [wantsOpus]) or it is wholly on the phone in it ([whole]); otherwise it follows the new
     * place. Before, the tracks ahead kept the form they were given at home, so leaving home sent each one not yet wholly
     * fetched as the file itself over mobile data, with Opus chosen.
     */
    fun keepsForm(playing: Boolean, begun: Boolean, heldOpus: Boolean, wantsOpus: Boolean, whole: () -> Boolean): Boolean =
        playing || begun || heldOpus == wantsOpus || whole()
}
