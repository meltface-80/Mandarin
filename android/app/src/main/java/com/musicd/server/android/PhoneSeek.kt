package com.musicd.server.android

import androidx.media3.common.Player
import com.musicd.server.client.SeekFrom

/**
 * The phone's player sent to a point in its track (bug list item 592). A track still being made as it plays (a
 * Spotify track, fetched as Soloist plays it) comes with no length and nothing to seek by, and the player started it
 * again from its start: where it can't seek, the track is asked for again from that point (SeekFrom.kt), in the same
 * place in the queue, and the position and length said are the track's own.
 */
internal object PhoneSeek {
    /** [player] sent [seconds] into its track: by its own seek where it can, else the track asked for from there. */
    fun to(player: Player, seconds: Double) {
        val item = player.currentMediaItem
        val url = url(player)
        val begun = SeekFrom.begunAt(url)
        if (item == null || url == null || !SeekFrom.applies(url) || (player.isCurrentMediaItemSeekable && seconds >= begun)) {
            player.seekTo(((seconds - begun) * 1000).toLong().coerceAtLeast(0))
            return
        }
        val index = player.currentMediaItemIndex
        player.replaceMediaItem(index, item.buildUpon().setUri(SeekFrom.address(url, seconds)).build())
        player.seekTo(index, 0)
    }

    /** Where [player] is in its track, seconds: where its stream began, and how far into it. */
    fun position(player: Player): Double = SeekFrom.position(url(player), player.currentPosition)

    /** Its track's length, seconds: the player's where it knows it of the whole track, else the track's own. */
    fun length(player: Player): Double =
        SeekFrom.length(url(player), player.duration, player.currentMediaItem?.mediaMetadata?.extras?.getDouble("duration", 0.0) ?: 0.0)

    /** The track [url] is cached as: none for one begun part way, never kept as the track. */
    fun cachedIdOf(url: String): Long? = SeekFrom.cachedIdOf(url)

    private fun url(player: Player) = player.currentMediaItem?.localConfiguration?.uri?.toString()
}
