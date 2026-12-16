package com.musicd.server.android

import android.util.Log
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player

/**
 * A track the phone's player skips (item 633, core TrackGiveUp): its tries spent, started again once the server was
 * back, and failing through its tries again with the server answering, so the track itself is the trouble (a file the
 * server can't read, say). Said in Mandarin's log with why; the player moves on to the next track, playing if it was.
 * The last track is left where it is. Main thread.
 */
internal object FailingTrack {
    fun skip(player: Player, track: String?, error: PlaybackException) {
        Log.w("PhonePlayer", "skipping track $track: it failed again once the server was back, the server answering (${error.errorCodeName}: ${error.cause?.message})")
        if (!player.hasNextMediaItem()) return
        val wasPlaying = player.playWhenReady
        player.seekToNextMediaItem()
        player.prepare()
        player.playWhenReady = wasPlaying
    }
}
