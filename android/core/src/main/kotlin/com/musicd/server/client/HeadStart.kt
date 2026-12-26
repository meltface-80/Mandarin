package com.musicd.server.client

/**
 * A Spotify track's head start away from home (bug list item 708). Soloist makes a Spotify track only a little faster
 * than it plays (about 1.1 times), so what the phone holds of it grows by a tenth of a second each second: started on
 * the second and a half every track starts on, the first hiccup of a mobile network stopped it, and again after each
 * three seconds caught up. Such a track, streamed away from home, starts once [START_MS] of it is held, and after a
 * stall once [AGAIN_MS] is, enough to ride out a dropout of as long. Every other track, and any at home, as before.
 */
object HeadStart {
    /** Held before a Spotify track away starts. */
    const val START_MS = 6_000L

    /** Held before it carries on after a stall. */
    const val AGAIN_MS = 10_000L

    /**
     * What must be held before the playing track starts or carries on: for a track [made] as it plays, [streamed] (not
     * a file on the phone), with the phone [away], [START_MS] or after a stall ([rebuffering]) [AGAIN_MS]; null for
     * every other, which starts as it always has.
     */
    fun needMs(made: Boolean, streamed: Boolean, away: Boolean, rebuffering: Boolean): Long? =
        if (made && streamed && away) (if (rebuffering) AGAIN_MS else START_MS) else null
}
